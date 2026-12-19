"""Extract newspaper notices and reconcile them with Holy Rosary memorial sources.

Reads the private harvest store (newspapers.sqlite), the survey and Vincent database
(memorials.sqlite), the VA snapshot (research.sqlite) and optional manual decisions
(decisions.csv). Writes a rebuilt unified research database (memorial-research.sqlite)
and review CSVs. Nothing is sent anywhere. Reruns replace derived output and keep
inputs, manual decisions and the harvest cache unchanged.

    python -m scripts.obituaries            # rebuild database and reports

Matching standard for public display (status 'verified'), documented in
docs/memorials.md: a compatible family name and given name plus at least one exact
full date shared with the known person (death or birth), or a full-name match
published 0-21 days after the known death with a consistent stated age or a
Holy Rosary/Kaplan burial statement. The rule must select exactly one person.
Anything weaker stays private as 'probable' or 'uncertain'.
"""
import csv
import hashlib
import json
import os
import re
import sqlite3
import tempfile
import unicodedata
from collections import defaultdict
from contextlib import closing
from datetime import date, datetime, timezone
from pathlib import Path

from scripts.newspapers import PROVIDER, STORE, parse_page_id, viewer_url

ROOT = Path(__file__).resolve().parents[1]
REVIEW = Path(os.environ.get('POODOO_REVIEW') or ROOT / 'review')
FOLDER = REVIEW / 'holy-rosary-db'
TARGET = FOLDER / 'memorial-research.sqlite'
REPORTS = FOLDER / 'reports'
DECISIONS = FOLDER / 'decisions.csv'

MONTHS = {m: i for i, names in enumerate([
    ('jan', 'january'), ('feb', 'february', 'febr'), ('mar', 'march'), ('apr', 'april'), ('may',),
    ('jun', 'june'), ('jul', 'july'), ('aug', 'august'), ('sep', 'sept', 'september'),
    ('oct', 'october'), ('nov', 'november'), ('dec', 'december')], 1) for m in names}
MONTH = r'(jan(?:uary)?|feb(?:r?uary|r)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
DATE = re.compile(MONTH + r'\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(1[89]\d\d|20[0-2]\d)\b', re.I)
DAY_DATE = re.compile(r'(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday),?\s+' + MONTH + r'\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(1[89]\d\d|20[0-2]\d))?', re.I)

# Holy Rosary names and OCR-tolerant spellings, longest first.
HOLY = (r'(?:our\s+lady\s+of\s+(?:the\s+)?)?(?:most\s+)?h\s?o\s?l\s?[yv]\s*r\s?o\s?s\s?[ae]?\s?r?\s?[yv]'
        r'(?:\s+(?:roman\s+)?catholic)?(?:\s+church)?\s+(?:cem[ce]t[ae]r[yv]|cemetery|mausoleum|cem\b)')
KAPLAN_CATHOLIC = (r'(?:kaplan\s+catholic\s+(?:cem[ce]t[ae]r[yv]|mausoleum)|catholic\s+(?:cem[ce]t[ae]r[yv]|mausoleum)\s+'
                   r'(?:in|of|at)\s+kaplan|kaplan\s+mausoleum)')
KAPLAN = r'kaplan\s+(?:cem[ce]t[ae]r[yv]|cemetary)'
OTHER = re.compile(r'\b(cossinade|abshire|sacred\s+heart|st\.?\s+mary|magdalen|graceland|greenlawn|woodlawn|'
                   r'lafayette\s+memorial|memorial\s+park|st\.?\s+joseph|hebert|meaux|forked\s+island|indian\s+bayou|'
                   r'leblanc|gueydan|abbeville|erath|maurice|cow\s+island|esther|henry|perry|rayne|crowley|lake\s+arthur|'
                   r'st\.?\s+theresa|st\.?\s+anne|mt\.?\s+zion|mount\s+zion|sunset|our\s+lady\s+of\s+lourdes|'
                   r'st\.?\s+peter|holy\s+cross|st\.?\s+john|st\.?\s+leo|st\.?\s+(?:paul|alphonsus)|evergreen|'
                   r'riverside|calvary|duson)\s+(?:catholic\s+|baptist\s+|methodist\s+|memorial\s+)?(?:cem[ce]t[ae]r[yv]|mausoleum|park)\b', re.I)
BURIAL_VERB = re.compile(r'(bu(?:r\s?[il1]|n)\s?al|buried|interment|interred|entomb\w*|laid\s+to\s+rest|rest\s+in|internment|inurn\w*)', re.I)
FUTURE = re.compile(r'\b(will|shall|is\s+to\s+be|to\s+be\s+held)\b', re.I)
ANY_CEMETERY = re.compile(r"((?:[A-Z][\w.'’]*\s+){1,5})(?:Cem[ce]t[ae]r[yv]|Mausoleum|Memorial\s+Park|Memorial\s+Gardens)\b")
OPENER = re.compile(r'^(?:[A-Z][A-Z. ]{2,24}\s*[-–—~:\ufffd]\s*)?(?:funeral\s+(?:services|mass|rites)|services\s+for|graveside|a\s+mass\s+of|mass\s+of\s+christian|'
                    r'a\s+memorial|memorial\s+(?:services?|mass)|final\s+rites|last\s+rites|rites\s+for|requiem|'
                    r'a\s+funeral|a\s+graveside|private\s+(?:services|graveside|burial)|religious\s+services|'
                    r'a\s+celebration\s+of|a\s+service|visitation\s+for|in\s+loving\s+memory|in\s+memoriam)\b', re.I)
HEADLINE = re.compile(r"^(?:(?:death|funeral|rites|last\s+rites|services)\s+(?:of|for)\s+.{3,40}|.{3,45}\s+(?:dies|died|dead|passes|succumbs|buried|is\s+buried|laid\s+to\s+rest|rites|funeral))\s*[.!]?$", re.I)
YEARS = re.compile(r'\b(1[89]\d\d|20[0-2]\d)\s*[-–—~]+\s*(1[89]\d\d|20[0-2]\d)\b')
NOT_NAME = {'funeral', 'funerals', 'services', 'service', 'mass', 'church', 'catholic', 'burial', 'rosary', 'cemetery', 'home',
            'hospital', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'held', 'rites',
            'obituary', 'obituaries', 'kaplan', 'abbeville', 'gueydan', 'lafayette', 'crowley', 'memorial', 'center',
            'medical', 'general', 'parish', 'vermilion', 'louisiana', 'january', 'february', 'march', 'april', 'june',
            'july', 'august', 'september', 'october', 'november', 'december', 'set', 'for', 'dies', 'died', 'today'}
SECTION_HEAD = re.compile(r'^(?:obituar(?:y|ies)|deaths?|death\s+notices?|funerals?)\s*$', re.I)
NAME_TOKEN = r"(?:[A-Z][a-zA-Z'’\-]+|[A-Z]\.|\"[A-Za-z' .]+\"|“[^”]{1,20}”|\([A-Z][a-zA-Z'’\- ]{1,30}\))"
NAME_AGE = re.compile(r'(?:\b(?:for|of|is|honoring\s+the\s+life\s+of|life\s+of)\s+)?(?:the\s+late\s+)?'
                      r'(?P<title>(?:Mr|Mrs|Miss|Ms|Dr)\.?\s+)?(?P<name>' + NAME_TOKEN + r'(?:\s+' + NAME_TOKEN + r'){1,6})'
                      r'(?:,\s*(?:Jr|Sr|II|III|IV)\.?)?[,.]\s*(?:aged?\s+)?(?P<age>\d{1,3})\s*(?:[,.]\s|years|of\b|who\b|was\b)')
NAME_MEMORY = re.compile(r'(?i:\b(?:memory|life)\s+of\s+(?:the\s+late\s+)?)(?P<title>(?:Mr|Mrs|Miss|Ms|Dr)\.?\s+)?'
                         r'(?P<name>' + NAME_TOKEN + r'(?:\s+' + NAME_TOKEN + r'){1,6})')
NAME_FOR = re.compile(r'(?i:\b(?:services|rites|mass|burial|funeral)\s+(?:will\s+be\s+held\s+|were\s+held\s+|was\s+held\s+|'
                      r'is\s+set\s+|are\s+set\s+)?(?:[a-z ]{0,40}?)\bfor\s+(?:the\s+late\s+)?)(?P<title>(?:Mr|Mrs|Miss|Ms|Dr)\.?\s+)?'
                      r'(?P<name>' + NAME_TOKEN + r'(?:\s+' + NAME_TOKEN + r'){1,6})')
HOLY_ROSARY_CLASSES = ('holy_rosary_burial_confirmed', 'holy_rosary_burial_planned', 'holy_rosary_entombment_confirmed',
                       'holy_rosary_entombment_planned', 'probable_kaplan_cemetery')
HR_SQL = '(' + ','.join(f"'{c}'" for c in HOLY_ROSARY_CLASSES) + ')'
SUFFIX = {'jr', 'sr', 'ii', 'iii', 'iv'}
NICK = {}
for group in ['william bill billy will willie', 'robert bob bobby rob', 'joseph joe joey jos', 'john johnny jack jean',
              'james jim jimmy', 'charles charlie chas', 'edward ed eddie', 'elizabeth betty beth liz',
              'margaret maggie peggy marguerite', 'mary marie', 'richard dick rick ricky', 'thomas tom tommy',
              'michael mike', 'joseph jos joe', 'alphonse al', 'albert al bert', 'alfred al fred', 'frederick fred',
              'gerald jerry', 'kenneth ken kenny', 'lawrence larry', 'leonard leo', 'patrick pat', 'raymond ray',
              'ronald ron ronnie', 'donald don donnie', 'douglas doug', 'eugene gene', 'francis frank', 'gregory greg',
              'henry hank', 'louis lou', 'pierre peter pete', 'theodore ted', 'catherine kathy cathy katie',
              'dorothy dot', 'evangeline vangie', 'genevieve gen', 'josephine jo josie', 'virginia ginny',
              'anthony tony', 'benjamin ben', 'daniel danny dan', 'david dave', 'samuel sam', 'stephen steve',
              'steven steve', 'timothy tim', 'walter walt', 'wilfred will', 'nicholas nick', 'philip phil',
              'helen nell', 'eleanor ellie', 'clarence clare', 'clifford cliff', 'curtis curt', 'herbert herb']:
    words = group.split()
    for word in words:
        NICK.setdefault(word, set()).update(words)


def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def norm(text):
    return ' '.join(re.findall(r'[a-z0-9]+', unicodedata.normalize('NFKD', text or '').encode('ascii', 'ignore').decode().lower()))


def iso(month, day, year):
    try:
        return date(int(year), MONTHS[month.lower().rstrip('.')[:3] if month.lower()[:4] != 'sept' else 'sep'], int(day)).isoformat()
    except (KeyError, ValueError, TypeError):
        return None


def lev1(a, b):
    """True when two words differ by at most one edit."""
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) == len(b):
        return sum(x != y for x, y in zip(a, b)) == 1
    if len(a) > len(b):
        a, b = b, a
    return any(a == b[:i] + b[i + 1:] for i in range(len(b)))


def split_name(raw):
    """Return given names, family name, nicknames, maiden candidates and suffix from a printed name."""
    nick = [norm(n) for n in re.findall(r'["“]([^"”]{1,20})["”]', raw)]
    maiden = [norm(n) for n in re.findall(r'\(([^)]{1,30})\)', raw)]
    rest = re.sub(r'["“][^"”]*["”]|\([^)]*\)', ' ', raw)
    words = [w for w in norm(rest).split() if w not in ('mr', 'mrs', 'miss', 'ms', 'dr', 'the', 'late')]
    suffix = next((w for w in words if w in SUFFIX), None)
    words = [w for w in words if w not in SUFFIX]
    if len(words) < 2:
        return None
    return dict(given=words[:-1], family=words[-1], nick=nick, maiden=maiden, suffix=suffix, middle=words[1:-1])


def given_compatible(a, b):
    """Strength: 2 full given-name match, 1 initial or nickname, 0 none."""
    best = 0
    for x in a:
        for y in b:
            if x == y and len(x) > 1:
                return 2
            if len(x) == 1 or len(y) == 1:
                if x[0] == y[0]:
                    best = max(best, 1)
            elif y in NICK.get(x, ()) or x in NICK.get(y, ()) or (len(x) >= 4 and len(y) >= 4 and (x.startswith(y) or y.startswith(x))):
                best = max(best, 1)
    return best


def age_on(birth, death):
    try:
        b, d = date.fromisoformat(birth), date.fromisoformat(death)
    except (TypeError, ValueError):
        return None
    return d.year - b.year - ((d.month, d.day) < (b.month, b.day))


def short_id(prefix, value):
    return prefix + hashlib.sha1(value.encode()).hexdigest()[:12]


# ---------------------------------------------------------------- articles

def flatten(text):
    """Join OCR lines into one string, rejoining words hyphenated across lines."""
    text = re.sub(r'(?<=[a-z])[\xad\ufffd-]\s*\n\s*(?=[a-z])', '', text)
    text = re.sub(r'(?<=[a-z])\xad\s+(?=[a-z])', '', text)
    text = re.sub(r'(?<=[a-z])\ufffd\s+(?=[a-z])', '', text)
    text = text.replace('\xad', '').replace('\ufffd', ' - ')
    return re.sub(r'\s+', ' ', text).strip()


def unspace(line):
    """Close letter-spaced display type such as 'D or a Sampl e L an d ry'."""
    pieces = [w for w in re.findall(r'(?:^|(?<=\s))[A-Za-z]{1,2}(?=\s|$)', line)
              if w.lower() not in ('a', 'an', 'in', 'at', 'of', 'to', 'on', 'st', 'mr', 'dr', 'la', 'de', 'by', 'or', 'is')]
    if len(pieces) >= 3:
        return re.sub(r'(?<=[A-Za-z]) (?=[a-z])', '', line)
    return line


def body_height(lines):
    heights = sorted(l[3] for l in lines if l[3] > 0)
    return heights[len(heights) // 2] if heights else 10


def columns(lines):
    """Column index for each line from its left edge and the typical line width."""
    widths = sorted(l[2] for l in lines if l[2] > 0)
    pitch = (widths[len(widths) // 2] if widths else 100) * 1.05
    left = min((l[0] for l in lines), default=0)
    return [int(round((l[0] - left) / pitch)) for l in lines]


def order_quality(lines, cols):
    """Share of consecutive lines that continue down the same column."""
    if len(lines) < 2:
        return 1.0
    good = sum(1 for k in range(1, len(lines)) if cols[k] == cols[k - 1] and 0 <= lines[k][1] - lines[k - 1][1] < lines[k][3] * 4)
    return good / (len(lines) - 1)


def reading_order(lines, force=False):
    """Keep the scanned order unless it jumps between columns too often; then read each
    column top to bottom. Old single-block pages need this, laid-out pages do not."""
    cols = columns(lines)
    if order_quality(lines, cols) >= .6 and not force:
        return lines
    ranked = sorted(range(len(lines)), key=lambda k: (cols[k], lines[k][1], lines[k][0]))
    ordered = [lines[k] for k in ranked]
    return ordered if order_quality(ordered, [cols[k] for k in ranked]) > order_quality(lines, cols) else lines


def segment(lines):
    """Split one page's OCR lines into candidate notices.

    A notice starts at an opener phrase, a headline such as 'JOHN DOE DIES', or a
    printed name with an age at the start of a sentence. Up to three preceding lines
    set in larger type (a name, a date range) are attached as the notice heading.
    Lines are in the scanned column order. Returns (start, end) line ranges."""
    if not lines:
        return []
    body = body_height(lines)
    starts = []
    for i, (x, y, w, h, text) in enumerate(lines):
        t = text.strip()
        prev = lines[i - 1][4].strip() if i else ''
        sentence = not prev or prev.endswith(('.', ':', '!', '"', '”')) or (i and lines[i - 1][3] >= body * 1.3)
        headline = (h >= body * 1.15 or t.isupper()) and len(t) < 60 and HEADLINE.match(t)
        if OPENER.match(t) or headline or (sentence and NAME_AGE.match(t)):
            j = i
            while (j > 0 and i - j < 3 and lines[j - 1][3] >= max(body * 1.3, h * 1.15) and len(lines[j - 1][4]) < 60
                   and not SECTION_HEAD.match(lines[j - 1][4].strip())):
                j -= 1
            if not starts or j > starts[-1]:
                starts.append(j)
    ranges = []
    for n, start in enumerate(starts):
        end = starts[n + 1] if n + 1 < len(starts) else len(lines)
        # Long runs or section headings end a notice early.
        for k in range(start + 1, end):
            if SECTION_HEAD.match(lines[k][4].strip()) or k - start > 140:
                end = k
                break
        ranges.append((start, end))
    return ranges


def heading_name(lines, body):
    """Name and life years from a notice heading: lines set larger than the notice text,
    or a headline such as 'MRS. ALMA EXAMPLE DIES'."""
    if not lines:
        return None, None
    text_height = next((l[3] for l in lines if l[3] < body * 1.3), body)
    head = []
    for line in lines[:3]:
        if line[3] < max(body * 1.3, text_height * 1.15):
            break
        head.append(unspace(line[4].strip()))
    first = lines[0][4].strip()
    if not head and HEADLINE.match(first):
        head = [first]
    if not head:
        return None, None
    text = ' '.join(head)
    years = YEARS.search(text)
    text = DATE.sub(' ', YEARS.sub(' ', text))
    text = re.sub(r'\b(?:1[89]\d\d|20[0-2]\d)\b|[~–—]', ' ', text)
    text = re.sub(r'\s+', ' ', text).strip(' ,.')
    if HEADLINE.match(text):
        text = re.sub(r'^(?:death|funeral|rites|last\s+rites|services)\s+(?:of|for)\s+|\s+(?:dies|died|dead|passes|succumbs|is\s+buried|buried|laid\s+to\s+rest|rites|funeral)\s*[.!]?$', '', text, flags=re.I)
    if text.isupper():
        text = text.title()
    return clean_name(text), (years.groups() if years else None)


TITLES = ('mr', 'mrs', 'miss', 'ms', 'dr')
NAME_WORD = re.compile(NAME_TOKEN + r'[,.]?$')


def clean_name(raw):
    """Return the first run of two or more name words in a printed phrase.

    Lowercase words, place datelines ('HOUMA -'), weekdays and similar words end a
    run, so 'Houma funeral services set for Tom Jay Example' gives 'Tom Jay Example'.
    A title before the run is kept and a trailing possessive is dropped."""
    words = re.findall(r'"[^"]{1,20}"|“[^”]{1,20}”|\([^)]{1,30}\)|\S+', raw or '')
    runs, run, title = [], [], None
    for word in words + ['.end']:
        key = norm(word)
        dateline = word.isupper() and len(word) > 2 and not all(w.isupper() for w in words if NAME_WORD.match(w))
        if NAME_WORD.match(word) and key not in NOT_NAME and not dateline and "'" not in word[:-2]:
            if key in TITLES and not run:
                title = word.rstrip('.,') + '.'
                continue
            run.append(word.rstrip(','))
            if word.endswith(',') or (word.endswith('.') and len(key) > 1 and key not in SUFFIX):
                runs.append((title, run)); run, title = [], None
        else:
            if run:
                runs.append((title, run))
            run = []
            if key not in TITLES:
                title = None
    for title, run in runs:
        run[-1] = re.sub(r"['’]s$", '', run[-1]).rstrip('.') if len(run[-1]) > 2 else run[-1]
        name = ' '.join(([title] if title else []) + run)
        if split_name(name) and len(run) <= 7:
            return name
    return None


def classify_burial(text):
    """Return burial class, cemetery as printed, disposition and the deciding phrase.

    The first burial statement in the notice decides, so a notice that runs into the
    next one in the same column keeps its own burial."""
    flat = flatten(text)
    found = []
    church = re.search(r'holy\s+rosary\s+(?:roman\s+)?(?:catholic\s+)?church|church\s+of\s+(?:our\s+lady\s+of\s+)?(?:the\s+)?(?:most\s+)?holy\s+rosary', flat, re.I)
    named = [(k, m) for k, pattern in (('holy_rosary', HOLY), ('kaplan_catholic', KAPLAN_CATHOLIC), ('kaplan', KAPLAN))
             for m in re.finditer(pattern, flat, re.I)]
    named += [('other', m) for m in OTHER.finditer(flat)]
    covered = [m.span() for _, m in named]
    named += [('other', m) for m in ANY_CEMETERY.finditer(flat)
              if not re.search(r'holy\s*ros|kaplan', m.group(0), re.I) and not any(a <= m.end() and m.start() <= b for a, b in covered)]
    for kind, m in named:
        before = flat[max(0, m.start() - 160):m.start()]
        verb = list(BURIAL_VERB.finditer(before))
        if not verb:
            continue
        clause = before[verb[-1].start():]
        if re.search(r'[.;]\s+[A-Z]', clause) or len(clause) > 120:
            continue  # verb belongs to an earlier sentence
        found.append((m.start(), kind, m, verb[-1], before))
    if found:
        found.sort(key=lambda f: f[0])
        _, kind, m, verb, before = found[0]
        phrase = (before[verb.start():] + m.group(0))[-220:]
        if kind == 'other':
            return ('holy_rosary_church_burial_elsewhere' if church else 'other_cemetery'), m.group(0).strip(), 'burial', phrase
        tense = 'planned' if FUTURE.search(before[max(0, verb.start() - 40):]) else 'confirmed'
        mausoleum = 'mausoleum' in m.group(0).lower() or 'entomb' in verb.group(0).lower()
        if kind == 'kaplan':
            label = 'probable_kaplan_cemetery'
        elif mausoleum:
            label = 'holy_rosary_entombment_' + tense
        else:
            label = 'holy_rosary_burial_' + tense
        return label, m.group(0), 'entombment' if mausoleum else 'burial', phrase
    if re.search(r'cremat|inurn', flat, re.I):
        return 'cremation', None, 'cremation', None
    if re.search(r'memorial\s+(?:service|mass)', flat, re.I):
        return 'memorial_service_only', None, None, None
    if re.search(r'holy\s*rosary\s+cem|kaplan\s+(?:catholic\s+)?cem', flat, re.I):
        return 'cemetery_mention', None, None, None
    return 'no_burial_information', None, None, None


def kind_of(text):
    flat = re.sub(r'\s+', ' ', text).lower()
    if re.match(r'\s*(in loving memory|in memoriam|in memory of|remembering)', flat) or re.search(r'\b(\w+ )?years? ago (today|this)\b|anniversary of (his|her) death', flat[:300]):
        return 'memorial'
    if re.search(r'\bcard of thanks\b|wish(es)? to thank|would like to thank', flat[:200]):
        return 'reference'
    if re.search(r'surviv(ed|ors)|preceded in death|was born|is survived|born (on|in)', flat):
        return 'obituary'
    if re.search(r'\b(died|passed away|death of|expired)\b', flat):
        return 'death_notice' if len(flat) < 900 else 'obituary'
    if re.search(r'\b(funeral|services|mass of christian burial|graveside)\b', flat):
        return 'funeral'
    return 'reference'


def extract(text, heading=None):
    """Facts from one notice; every value keeps the text it came from.

    heading is (name, (birth_year, death_year)) read from the notice heading."""
    flat = flatten(text)
    facts = {}
    head_name, years = heading or (None, None)
    for m in [*NAME_AGE.finditer(flat[:700]), *NAME_FOR.finditer(flat[:700]), *NAME_MEMORY.finditer(flat[:700])]:
        name = clean_name((m.groupdict().get('title') or '') + m.group('name'))
        if not name:
            continue
        facts['name_raw'] = name
        if m.groupdict().get('age'):
            age = int(m.group('age'))
            if 0 < age < 115:
                facts['age'] = age
        break
    if head_name:
        body = split_name(facts.get('name_raw') or '')
        head = split_name(head_name)
        # A heading name wins unless the body gives the same family with more detail.
        if not body or body['family'] != head['family'] or len(head['given']) >= len(body['given']):
            facts['name_raw'] = head_name
        facts['heading_name'] = head_name
    if years:
        facts['years'] = '-'.join(years)
        facts['birth_year'], facts['death_year'] = int(years[0]), int(years[1])
    for label, pattern in (('death', r'(?:died|passed away|death\s+(?:occurred|came)|expired|entered\s+(?:into\s+)?eternal)[^.]{0,80}?'),
                           ('birth', r'(?:was\s+born|born)(?:(?!married|wed\b|moved|graduat)[^.]){0,60}?')):
        mm = re.search(pattern + '(' + DATE.pattern + ')', flat, re.I)
        if mm:
            d = DATE.search(mm.group(1))
            facts[label + '_raw'] = d.group(0)
            facts[label] = iso(*d.groups())
    if facts.get('birth') and facts.get('age'):
        # A birth date that disagrees with the stated age was read from another clause.
        anchor = facts.get('death') or facts.get('birth')
        if anchor != facts['birth'] and abs(age_on(facts['birth'], anchor) - facts['age']) > 1:
            facts['ocr_flags_birth'] = facts.pop('birth')
    if 'death' not in facts:
        mm = re.search(r'(?:died|passed away|expired)[^.]{0,40}?(' + DAY_DATE.pattern + ')', flat, re.I)
        if mm:
            facts['death_raw'] = mm.group(1)
    place = re.search(r'(?:died|passed away)[^.]{0,60}?\bat\s+([A-Z][\w.\' -]{3,60}?)(?:\s+in\s+([A-Z][a-z]+))?[.,]', flat)
    if place:
        facts['death_place'] = place.group(0)[-120:]
    born = re.search(r'(?:native\s+of|born\s+in)\s+([A-Z][a-zA-Z.\' ]{2,40}?)(?:[,.]|\s+(?:on|and|he|she))', flat)
    if born:
        facts['birthplace'] = born.group(1).strip()
    home = re.search(r'([A-Z][\w\'’-]+(?:\s+[A-Z&][\w\'’-]+){0,3}\s+Funeral\s+Home(?:\s*(?:-|of|in)\s*[A-Z][a-z]+)?)', flat)
    if home:
        facts['funeral_home'] = home.group(1)
    service = re.search(r'(?:funeral\s+services?|mass\s+of\s+christian\s+burial|services|graveside\s+services?)[^.]{0,120}?(' + DATE.pattern + '|' + DAY_DATE.pattern + ')', flat, re.I)
    if service:
        facts['service_raw'] = service.group(1)
        d = DATE.search(service.group(1))
        if d:
            facts['service_date'] = iso(*d.groups())
    burial, printed, disposition, phrase = classify_burial(flat)
    facts.update(burial_class=burial, cemetery_raw=printed, disposition=disposition, burial_phrase=phrase)
    loc = re.search(r'\b(?:section|sec\.)\s+([A-P])\b[^.]{0,30}?(?:row\s+(\d+))?|\bcrypt\s+(\w+)|\bplot\s+(\w+)', flat, re.I)
    if loc:
        facts['location_detail'] = loc.group(0)
    cont = re.findall(r'(?:continued|cont\'?d|see\s+[\w ]{1,30})\s+(?:on\s+)?(?:page|pg\.?|p\.)\s*(\d{1,2}|[A-D]\d?)\b', flat, re.I)
    if cont:
        facts['continued_pages'] = sorted(set(cont))
    facts['ocr_flags'] = [flag for flag, ok in (('short', len(flat) < 160), ('noisy', len(re.findall(r'[^\w\s.,;:\'"()\-]', flat)) > len(flat) * .04)) if ok]
    return facts


def infer_death_year(facts, text, issued):
    """Date a death printed without a year ('died Saturday, February 25') from the issue
    date when it falls within 60 days before the issue. The printed text stays in death_raw."""
    if facts.get('death') or not issued:
        return facts
    m = re.search(r'(?:died|passed\s+away|expired)[^.]{0,60}?\b' + MONTH + r'\.?\s+(\d{1,2})(?:st|nd|rd|th)?\b(?!,?\s+\d{4})', flatten(text), re.I)
    if not m:
        return facts
    issue = date.fromisoformat(issued)
    for year in (issue.year, issue.year - 1):
        found = iso(m.group(1), m.group(2), year)
        if found and 0 <= (issue - date.fromisoformat(found)).days <= 60:
            facts.update(death=found, death_raw=facts.get('death_raw') or m.group(0)[-60:], death_basis='year from issue date')
            break
    return facts


def articles_for(page_id, lines):
    issue = parse_page_id(page_id)
    lines = reading_order(lines, force=bool(issue and issue[1] < '1960'))
    body = body_height(lines)
    for start, end in segment(lines):
        part = lines[start:end]
        text = '\n'.join(l[4] for l in part)
        flat = norm(text)
        if len(flat) < 60:
            continue
        death_words = re.search(r'\b(died|passed away|funeral|burial|buried|interment|entomb|cemetery|cemetary|survived|rosary|mass of christian|memoriam|memory)\b', flat)
        if not death_words:
            continue
        x0 = min(l[0] for l in part); y0 = min(l[1] for l in part)
        x1 = max(l[0] + l[2] for l in part); y1 = max(l[1] + l[3] for l in part)
        key = hashlib.sha1(flat[:240].encode()).hexdigest()[:10]
        yield dict(article_id=f'{page_id}#{key}', start=start, end=end, text=text,
                   bbox=[x0, y0, x1 - x0, y1 - y0], kind=kind_of(flatten(text)),
                   facts=infer_death_year(extract(text, heading_name(part, body)), text, issue[1] if issue else None))


# ---------------------------------------------------------------- known people

def known_people(memorials, research):
    people = {}
    with closing(sqlite3.connect(memorials.as_uri() + '?mode=ro', uri=True)) as db:
        for line, first, last, birth, death, reported, section, row, raw in db.execute(
                "SELECT id,first_name,last_name,birth,death,reported,section,row_number,raw FROM entries WHERE source='survey'"):
            body = re.sub(r'^\S+\s+\d*\s*\+?\s*', '', raw)
            body = body[:DATE.search(body).start()] if DATE.search(body) else body
            tokens = [w for w in norm(body).split() if not w.isdigit()]
            given = tokens[1:] if len(tokens) > 1 else ([norm(first)] if first else [])
            people['survey:' + line] = dict(id='survey:' + line, source='survey', family=norm(last).split()[-1] if norm(last) else '',
                                            given=[g for g in given if g], birth=birth, death=death, reported=reported,
                                            label=f'{first or ""} {last or ""}'.strip(), section=section, row=row)
        for oid, name, first, last, birth, death, url, evidence, published, raw in db.execute(
                'SELECT id,display_name,first_name,last_name,birth,death,url,evidence,published,raw FROM obits'):
            record = json.loads(raw)
            parts = split_name(name or '') or {}
            given = [w for w in norm(' '.join([first or '', record.get('middle_name') or ''])).split()]
            people['vincent:' + oid] = dict(id='vincent:' + oid, source='vincent', family=(norm(last).split() or [''])[-1],
                                            given=given, nick=parts.get('nick', []), birth=birth, death=death, url=url,
                                            label=name, evidence=evidence, published=published,
                                            maiden=parts.get('maiden', []))
        links = [(f'{s}:{e}', 'vincent:' + o, reason) for s, e, o, reason in db.execute(
            'SELECT source,entry_id,obit_id,reason FROM candidates')]
    if research.exists():
        with closing(sqlite3.connect(research.as_uri() + '?mode=ro', uri=True)) as db:
            for va_id, name, birth, death, cemetery, url in db.execute(
                    'SELECT va_id,display_name,birth,death,cemetery_as_recorded,source_url FROM va'):
                parts = split_name(name or '')
                if parts:
                    people['va:' + va_id] = dict(id='va:' + va_id, source='va', family=parts['family'], given=parts['given'],
                                                 birth=birth or None, death=death or None, url=url, label=name, cemetery=cemetery)
    return people, links


def name_score(article, person):
    """Return (family_exact, family_close, given_strength)."""
    if not article or not person.get('family'):
        return False, False, 0
    families = {article['family'], *article.get('maiden', [])}
    person_families = {person['family'], *person.get('maiden', [])}
    exact = bool(families & person_families)
    close = exact or any(lev1(a, b) for a in families for b in person_families if len(a) >= 6 and len(b) >= 6)
    # First names decide (with nicknames); a shared middle or maiden name is not enough.
    first = lambda p: p.get('given', [])[:1] + p.get('nick', [])
    given = given_compatible(first(article), first(person))
    return exact, close, given


def judge(facts, published, person):
    """Apply the documented matching standard. Returns (status, score, reasons)."""
    parsed = split_name(facts.get('name_raw') or '')
    exact, close, given = name_score(parsed, person)
    if not close or not given:
        return None
    reasons, score = [], 0
    if not exact:
        reasons.append('family name differs by one letter')
    elif given == 2:
        reasons.append('full name matches')
    # Middle names or initials on both sides must share an initial. Article extras include
    # maiden names, so 'Edna D.' agrees with 'Edna Marie Duplantis'.
    theirs = {w[0] for w in person.get('given', [])[1:] if w}
    ours = {w[0] for w in parsed['given'][1:] + parsed.get('maiden', []) + parsed.get('nick', []) if w}
    if theirs and parsed['given'][1:] and not theirs & ours:
        reasons.append('middle name conflicts')
        score -= 3
    for field in ('death', 'birth'):
        if facts.get(field) and person.get(field):
            if facts[field] == person[field]:
                reasons.append(f'{field} date matches')
                score += 3
            else:
                reasons.append(f'{field} date conflicts')
                score -= 4
    for field in ('birth', 'death'):
        year = facts.get(field + '_year')
        if year and person.get(field) and not facts.get(field):
            if int(person[field][:4]) == int(year):
                reasons.append(f'{field} year matches')
            else:
                reasons.append(f'{field} year conflicts')
                score -= 4
    days = None
    if person.get('death') and published:
        try:
            days = (date.fromisoformat(published) - date.fromisoformat(person['death'])).days
        except ValueError:
            pass
    if days is not None:
        if 0 <= days <= 21:
            reasons.append(f'published {days} days after death')
            score += 1
        elif days < 0 or days > 400:
            reasons.append(f'published {days} days from death')
            score -= 3
    # A stone cut before the death has a birth date only; measure the age at the notice.
    open_stone = person.get('source') == 'survey' and person.get('birth') and not person.get('death')
    known_age = age_on(person.get('birth'), person.get('death') or (open_stone and (facts.get('death') or published)) or None)
    if facts.get('age') is not None and known_age is not None:
        if abs(facts['age'] - known_age) <= 1:
            reasons.append('stated age consistent')
            score += 1
        else:
            reasons.append('stated age conflicts')
            score -= 3
    burial = (facts.get('burial_class') or '') in HOLY_ROSARY_CLASSES
    if burial:
        reasons.append('Kaplan or Holy Rosary burial stated')
        score += 1
    if given == 2:
        score += 1
    conflict = any('conflicts' in r for r in reasons) or (days is not None and (days < 0 or days > 400))
    date_match = any(r in reasons for r in ('death date matches', 'birth date matches'))
    timely_full = given == 2 and exact and days is not None and 0 <= days <= 21 and (
        'stated age consistent' in reasons or 'birth year matches' in reasons or burial)
    # A survey stone with no death date: the full name, its birth year (printed or from the
    # stated age) and a Holy Rosary burial statement must all agree.
    open_match = bool(open_stone and given == 2 and exact and burial and (
        'birth year matches' in reasons or 'stated age consistent' in reasons))
    if open_match:
        reasons.append('survey stone has no death date')
        timely_full = True
    if conflict:
        status = 'conflict' if date_match or timely_full else 'uncertain'
    elif date_match or timely_full:
        status = 'verified'
    elif days is not None and 0 <= days <= 60 and exact:
        status = 'probable'
    else:
        status = 'uncertain'
    return status, score, reasons


def similarity(a, b):
    """Share of five-word runs in common, relative to the shorter text (normalized input)."""
    def grams(text):
        words = text.split()
        return {' '.join(words[i:i + 5]) for i in range(max(1, len(words) - 4))}
    sa, sb = grams(a), grams(b)
    return len(sa & sb) / max(1, min(len(sa), len(sb)))


# ---------------------------------------------------------------- build

SCHEMA = """
CREATE TABLE meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE publications(name TEXT PRIMARY KEY, first_issue TEXT, last_issue TEXT, pages_reported INT,
    pages_discovered INT, pages_processed INT);
CREATE TABLE issues(publication TEXT, issue_date TEXT, pages_discovered INT, pages_processed INT,
    PRIMARY KEY(publication, issue_date));
CREATE TABLE pages(page_id TEXT PRIMARY KEY, publication TEXT, issue_date TEXT, page_label TEXT,
    viewer_url TEXT, provider TEXT, status TEXT, legacy INT, fetched_at TEXT, ocr_chars INT, articles INT, last_error TEXT);
CREATE TABLE articles(article_id TEXT PRIMARY KEY, source_id TEXT UNIQUE, page_id TEXT, seq INT, kind TEXT,
    headline TEXT, name_raw TEXT, name_norm TEXT, given TEXT, family TEXT, nicknames TEXT, maiden TEXT, suffix TEXT,
    age INT, birth_raw TEXT, birth TEXT, birthplace TEXT, death_raw TEXT, death TEXT, death_place TEXT,
    service_raw TEXT, service_date TEXT, funeral_home TEXT, cemetery_raw TEXT, disposition TEXT,
    burial_class TEXT, burial_phrase TEXT, location_detail TEXT, continued_pages TEXT, publication TEXT,
    published TEXT, page_label TEXT, viewer_url TEXT, provider TEXT, retrieved_at TEXT, bbox TEXT,
    line_start INT, line_end INT, text_sha256 TEXT, ocr_flags TEXT, confidence REAL, review_status TEXT);
CREATE VIRTUAL TABLE article_search USING fts5(article_id UNINDEXED, text);
CREATE TABLE facts(article_id TEXT, field TEXT, raw TEXT, normalized TEXT, PRIMARY KEY(article_id, field));
CREATE TABLE continuations(article_id TEXT, page_id TEXT, page_label TEXT, viewer_url TEXT, status TEXT,
    PRIMARY KEY(article_id, page_label));
CREATE TABLE copies(article_id TEXT, copy_of TEXT, relation TEXT, similarity REAL, PRIMARY KEY(article_id, copy_of));
CREATE TABLE people(person_id TEXT PRIMARY KEY, display_name TEXT, given TEXT, family TEXT, birth TEXT, death TEXT,
    basis TEXT, survey_line TEXT, burial_evidence TEXT, new_from_newspapers INT);
CREATE TABLE sources(source_id TEXT PRIMARY KEY, source_type TEXT, publisher TEXT, published TEXT, page TEXT,
    url TEXT, provider TEXT, stable_ref TEXT, retrieved_at TEXT);
CREATE TABLE person_sources(person_id TEXT, source_id TEXT, relation TEXT, status TEXT, method TEXT,
    PRIMARY KEY(person_id, source_id));
CREATE TABLE matches(article_id TEXT, target TEXT, status TEXT, score REAL, reasons TEXT, decided_by TEXT,
    PRIMARY KEY(article_id, target));
CREATE TABLE coverage(publication TEXT, year INT, pages_discovered INT, pages_processed INT, articles INT,
    holy_rosary_notices INT, PRIMARY KEY(publication, year));
CREATE TABLE searches(phrase TEXT, date_from TEXT, date_to TEXT, status TEXT, result_count INT, result_pages INT,
    pages_done INT, year_counts TEXT);
CREATE VIEW verified_sources AS SELECT p.person_id, p.display_name, s.* FROM person_sources ps
    JOIN people p USING(person_id) JOIN sources s USING(source_id) WHERE ps.status='verified';
"""


def load_decisions(path):
    if not path.exists():
        return {}
    with path.open(encoding='utf-8-sig', newline='') as f:
        return {(r['article_id'], r['target']): (r['decision'], r.get('note', '')) for r in csv.DictReader(f)
                if r.get('decision') in ('verified', 'rejected')}


def build(store=STORE, memorials=REVIEW / 'memorials.sqlite', research=FOLDER / 'research.sqlite',
          target=TARGET, reports=REPORTS, decisions=DECISIONS):
    people, links = known_people(Path(memorials), Path(research))
    by_family = defaultdict(list)
    for person in people.values():
        if person['family']:
            by_family[person['family']].append(person)
    decided = load_decisions(Path(decisions))
    target = Path(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        stage = Path(temp) / target.name
        with closing(sqlite3.connect(Path(store).as_uri() + '?mode=ro', uri=True)) as src, closing(sqlite3.connect(stage)) as db:
            db.executescript(SCHEMA)
            db.execute("INSERT INTO meta VALUES ('built_at', ?), ('provider', ?)", (now(), PROVIDER))
            db.executemany('INSERT INTO searches VALUES (?,?,?,?,?,?,?,?)', src.execute(
                'SELECT phrase,date_from,date_to,status,result_count,result_pages,pages_done,year_counts FROM searches'))
            fetched = {}
            for page_id, pub, issue, label, url, status, legacy, at, chars, error in src.execute(
                    'SELECT page_id,publication,issue_date,page_label,viewer_url,status,legacy,fetched_at,ocr_chars,last_error FROM pages'):
                fetched[page_id] = (pub, issue, label, url, status, at)
                db.execute('INSERT INTO pages VALUES (?,?,?,?,?,?,?,?,?,?,0,?)', (page_id, pub, issue, label, url, PROVIDER, status, legacy, at, chars,
                           'archive viewer reports the PDF cannot be displayed' if error == 'No page reference' else error))
            texts = {}
            for page_id, raw in src.execute("SELECT t.page_id, t.items FROM page_text t JOIN pages p USING(page_id) WHERE p.status='fetched' ORDER BY t.page_id"):
                pub, issue, label, url, status, at = fetched[page_id]
                seq = 0
                for art in articles_for(page_id, json.loads(raw)):
                    seq += 1
                    f = art['facts']
                    parsed = split_name(f.get('name_raw') or '') or {}
                    flat = norm(art['text'])
                    texts[art['article_id']] = flat
                    confidence = round(min(1.0, .25 + .2 * bool(parsed) + .15 * bool(f.get('death') or f.get('age'))
                                           + .2 * (f['burial_class'] not in ('no_burial_information',)) - .2 * len(f['ocr_flags'])), 2)
                    source_id = short_id('np-', art['article_id'])
                    db.execute('INSERT OR IGNORE INTO articles VALUES (' + ','.join('?' * 42) + ')', (
                        art['article_id'], source_id, page_id, seq, art['kind'], art['text'].split('\n', 1)[0][:120],
                        f.get('name_raw'), ' '.join(parsed.get('given', []) + [parsed.get('family', '')]).strip() or None,
                        ' '.join(parsed.get('given', [])) or None, parsed.get('family'), json.dumps(parsed.get('nick') or []),
                        json.dumps(parsed.get('maiden') or []), parsed.get('suffix'), f.get('age'), f.get('birth_raw'),
                        f.get('birth'), f.get('birthplace'), f.get('death_raw'), f.get('death'), f.get('death_place'),
                        f.get('service_raw'), f.get('service_date'), f.get('funeral_home'), f.get('cemetery_raw'),
                        f.get('disposition'), f['burial_class'], f.get('burial_phrase'), f.get('location_detail'),
                        json.dumps(f.get('continued_pages') or []), pub, issue, label, viewer_url(page_id), PROVIDER, at,
                        json.dumps(art['bbox']), art['start'], art['end'], hashlib.sha256(art['text'].encode()).hexdigest(),
                        json.dumps(f['ocr_flags']), confidence, 'unreviewed'))
                    db.execute('INSERT INTO article_search VALUES (?,?)', (art['article_id'], art['text']))
                    for field in ('name_raw', 'heading_name', 'years', 'age', 'birth_raw', 'death_raw', 'death_basis', 'death_place',
                                  'birthplace', 'funeral_home', 'service_raw', 'cemetery_raw', 'burial_phrase', 'location_detail'):
                        if f.get(field) is not None:
                            normal = {'birth_raw': f.get('birth'), 'death_raw': f.get('death'), 'service_raw': f.get('service_date'),
                                      'name_raw': ' '.join(parsed.get('given', []) + [parsed.get('family', '')]).strip() or None}.get(field, None)
                            db.execute('INSERT OR REPLACE INTO facts VALUES (?,?,?,?)', (art['article_id'], field, str(f[field]), normal))
                    slug = page_id.rsplit('_', 1)[0]
                    for cont in f.get('continued_pages') or []:
                        other = f'{slug}_{cont.lower()}'
                        state = 'fetched' if fetched.get(other, (0,) * 5)[4] == 'fetched' else ('known' if other in fetched else 'not harvested')
                        db.execute('INSERT OR IGNORE INTO continuations VALUES (?,?,?,?,?)', (
                            art['article_id'], other, cont, viewer_url(other) if state == 'fetched' else None, state))
                db.execute('UPDATE pages SET articles=? WHERE page_id=?', (seq, page_id))
            # Repeated and syndicated text, kept as separate sources.
            arts = db.execute('SELECT article_id, family, published, publication, page_id FROM articles WHERE family IS NOT NULL').fetchall()
            groups = defaultdict(list)
            for a in arts:
                groups[a[1]].append(a)
            for family, members in groups.items():
                members.sort(key=lambda a: a[2] or '')
                for i, a in enumerate(members):
                    for b in members[i + 1:]:
                        if (date.fromisoformat(b[2]) - date.fromisoformat(a[2])).days > 120:
                            break
                        s = similarity(texts[a[0]], texts[b[0]])
                        if s >= .5:
                            relation = ('same page' if a[4] == b[4] else 'same issue, another page' if (a[3], a[2]) == (b[3], b[2])
                                        else 'repeat in same publication' if a[3] == b[3] else 'shared text in another publication')
                            db.execute('INSERT OR IGNORE INTO copies VALUES (?,?,?,?)', (b[0], a[0], relation, round(s, 2)))
            # Identity matches.
            for article_id, published, family in db.execute('SELECT article_id, published, family FROM articles WHERE family IS NOT NULL').fetchall():
                row = db.execute("""SELECT name_raw, age, birth, death, burial_class,
                                    (SELECT raw FROM facts f WHERE f.article_id=a.article_id AND field='years')
                                    FROM articles a WHERE article_id=?""", (article_id,)).fetchone()
                facts = dict(name_raw=row[0], age=row[1], birth=row[2], death=row[3], burial_class=row[4])
                if row[5]:
                    facts['birth_year'], facts['death_year'] = map(int, row[5].split('-'))
                pool = set()
                for key in {family} | {f for f in by_family if len(f) >= 6 and len(family) >= 6 and lev1(f, family)}:
                    pool.update(p['id'] for p in by_family.get(key, []))
                results = []
                for pid in pool:
                    verdict = judge(facts, published, people[pid])
                    if verdict:
                        results.append((pid, *verdict))
                strong = [r for r in results if r[1] == 'verified']
                # The standard must single out one person per source (survey and Vincent records of
                # that person count once because they are linked through dates below).
                if len({people[r[0]]['family'] + str(people[r[0]].get('death')) + str(people[r[0]].get('birth')) for r in strong}) > 1:
                    results = [(pid, 'uncertain' if s == 'verified' else s, sc, rs + ['several people meet the standard']) for pid, s, sc, rs in results]
                for pid, status, score, reasons in results:
                    decision = decided.get((article_id, pid))
                    by = 'rule'
                    if decision:
                        status, by = decision[0], 'manual'
                    db.execute('INSERT OR REPLACE INTO matches VALUES (?,?,?,?,?,?)', (article_id, pid, status, score, json.dumps(reasons), by))
            for (article_id, pid), (decision, note) in decided.items():
                db.execute("""INSERT INTO matches VALUES (?,?,?,NULL,?, 'manual') ON CONFLICT(article_id,target)
                              DO UPDATE SET status=excluded.status, decided_by='manual'""", (article_id, pid, decision, json.dumps([note])))
            db.execute("""UPDATE articles SET review_status=coalesce((SELECT CASE WHEN max(status='verified') THEN 'matched'
                          WHEN max(status='conflict') THEN 'conflict' WHEN max(status='probable') THEN 'probable' ELSE 'uncertain' END
                          FROM matches m WHERE m.article_id=articles.article_id), 'unmatched')""")
            build_people(db, people, links)
            build_coverage(db)
            db.commit()
            if db.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
                raise ValueError('Database check failed')
        stage.replace(target)
    write_reports(target, Path(reports))
    with closing(sqlite3.connect(target)) as db:
        return dict(db.execute("""SELECT 'articles', count(*) FROM articles UNION ALL
                                   SELECT 'matched articles', count(*) FROM articles WHERE review_status='matched' UNION ALL
                                   SELECT 'people', count(*) FROM people UNION ALL
                                   SELECT 'verified links', count(*) FROM person_sources WHERE status='verified' AND relation='newspaper'"""))


def build_people(db, people, links):
    """Canonical people: survey entries first, then Vincent, VA and newspaper-only notices."""
    member = {}
    for pid, person in people.items():
        if person['source'] == 'survey':
            member[pid] = pid
    for survey, vincent, reason in links:
        if survey in people and vincent in people:
            s, v = people[survey], people[vincent]
            if all(not (s.get(k) and v.get(k)) or s[k] == v[k] for k in ('birth', 'death')):
                member.setdefault(vincent, survey)
    # VA records with the same family name and death date as a placed record.
    index = defaultdict(list)
    for pid, person in people.items():
        if person['source'] != 'va' and person.get('death'):
            index[(person['family'], person['death'])].append(pid)
    for pid, person in people.items():
        if person['source'] == 'va':
            hits = [h for h in index.get((person['family'], person.get('death')), [])
                    if given_compatible(person['given'], people[h]['given']) == 2]
            if hits:
                member[pid] = member.get(hits[0], hits[0])
    verified = db.execute("SELECT article_id, target FROM matches WHERE status='verified'").fetchall()
    holy = {r[0] for r in db.execute(f"SELECT article_id FROM articles WHERE burial_class IN {HR_SQL}")}
    relevant = {pid for pid, p in people.items() if p['source'] == 'survey' or (p['source'] == 'vincent' and p.get('evidence')) or p['source'] == 'va'}
    # A verified notice adds someone outside the survey only when it states a Kaplan burial.
    relevant |= {member.get(t, t) for a, t in verified if a in holy or member.get(t, t) in member.values()}
    for pid in sorted(relevant):
        root = member.get(pid, pid)
        p = people[root]
        if not db.execute('SELECT 1 FROM people WHERE person_id=?', (root,)).fetchone():
            db.execute('INSERT INTO people VALUES (?,?,?,?,?,?,?,?,?,0)', (
                root, p.get('label'), ' '.join(p.get('given', [])), p.get('family'), p.get('birth'), p.get('death'),
                p['source'], root.split(':', 1)[1] if p['source'] == 'survey' else None,
                'survey burial mark' if p.get('reported') else (p.get('evidence') or p.get('cemetery'))))
    for pid, person in people.items():
        root = member.get(pid, pid)
        if not db.execute('SELECT 1 FROM people WHERE person_id=?', (root,)).fetchone():
            continue
        if person['source'] in ('survey', 'vincent', 'va'):
            sid = short_id('src-', pid)
            publisher = {'survey': '1997 Holy Rosary cemetery survey', 'vincent': 'Vincent Funeral Home',
                         'va': 'VA Nationwide Gravesite Locator'}[person['source']]
            db.execute('INSERT OR IGNORE INTO sources VALUES (?,?,?,?,?,?,?,?,NULL)', (
                sid, person['source'], publisher, None, None, person.get('url'), publisher, pid))
            status = 'verified' if pid == root else 'linked by name and date'
            db.execute('INSERT OR IGNORE INTO person_sources VALUES (?,?,?,?,?)', (root, sid, person['source'], status, 'identity' if pid == root else 'candidate rule'))
    for article_id, target, status in db.execute('SELECT article_id, target, status FROM matches').fetchall():
        root = member.get(target, target)
        if not db.execute('SELECT 1 FROM people WHERE person_id=?', (root,)).fetchone():
            continue
        add_article_source(db, article_id)
        sid = db.execute('SELECT source_id FROM articles WHERE article_id=?', (article_id,)).fetchone()[0]
        current = db.execute('SELECT status FROM person_sources WHERE person_id=? AND source_id=?', (root, sid)).fetchone()
        rank = ['rejected', 'uncertain', 'probable', 'conflict', 'verified']
        if not current or (current[0] in rank and rank.index(status) > rank.index(current[0])):
            db.execute('INSERT OR REPLACE INTO person_sources VALUES (?,?,?,?,?)', (root, sid, 'newspaper', status, 'documented match rule'))
    # Newspaper-only people: Holy Rosary notices that no known person claims.
    seen = {}
    for article_id, name, given, family, birth, death, published, burial in db.execute(f"""
            SELECT article_id, name_raw, given, family, birth, death, published, burial_class FROM articles a
            WHERE (burial_class IN {HR_SQL}) AND family IS NOT NULL
              AND kind IN ('obituary','death_notice','funeral')
              -- A weak match (shared surname, partial given name) does not claim the notice;
              -- any stronger one, or a full-name match awaiting review, does.
              AND NOT EXISTS (SELECT 1 FROM matches m WHERE m.article_id=a.article_id AND m.status!='rejected'
                              AND (m.status!='uncertain' OR m.reasons LIKE '%full name matches%'))
            ORDER BY published""").fetchall():
        key = None
        for (g, f, d, pub), pid in seen.items():
            if f == family and given_compatible(given.split(), g.split()) == 2 and (
                    (death and d == death) or abs((date.fromisoformat(published) - date.fromisoformat(pub)).days) <= 45):
                key = pid
                break
        if not key:
            key = short_id('news:', article_id)
            seen[(given, family, death, published)] = key
            db.execute('INSERT INTO people VALUES (?,?,?,?,?,?,?,NULL,?,1)', (
                key, name, given, family, birth, death, 'newspaper', burial))
        add_article_source(db, article_id)
        sid = db.execute('SELECT source_id FROM articles WHERE article_id=?', (article_id,)).fetchone()[0]
        db.execute('INSERT OR IGNORE INTO person_sources VALUES (?,?,?,?,?)', (key, sid, 'newspaper', 'newspaper only', 'same name within 45 days'))


def add_article_source(db, article_id):
    db.execute("""INSERT OR IGNORE INTO sources SELECT source_id, 'newspaper', publication, published, page_label,
                  viewer_url, provider, article_id, retrieved_at FROM articles WHERE article_id=?""", (article_id,))


def build_coverage(db):
    db.execute("""INSERT INTO issues SELECT publication, issue_date, count(*), sum(status='fetched') FROM pages
                  GROUP BY publication, issue_date""")
    db.execute(f"""INSERT INTO coverage SELECT p.publication, CAST(substr(p.issue_date,1,4) AS INT), count(*),
                  sum(p.status='fetched'), coalesce(sum(p.articles),0),
                  (SELECT count(*) FROM articles a WHERE a.publication=p.publication AND substr(a.published,1,4)=substr(p.issue_date,1,4)
                     AND (a.burial_class IN {HR_SQL}))
                  FROM pages p GROUP BY p.publication, substr(p.issue_date,1,4)""")
    db.execute("""INSERT INTO publications SELECT publication, min(issue_date), max(issue_date), NULL, count(*),
                  sum(status='fetched') FROM pages GROUP BY publication""")


REPORT_QUERIES = {
    'newly-discovered-memorials.csv': """SELECT p.person_id, p.display_name, p.birth, p.death, p.burial_evidence,
        group_concat(s.publisher || ' ' || s.published || ' p.' || s.page, '; ') AS sources,
        group_concat(s.url, ' ') AS urls FROM people p JOIN person_sources ps USING(person_id) JOIN sources s USING(source_id)
        WHERE p.new_from_newspapers=1 GROUP BY p.person_id ORDER BY p.death, p.display_name""",
    'enriched-existing-memorials.csv': """SELECT p.person_id, p.display_name, p.birth, p.death, s.publisher, s.published,
        s.page, a.kind, a.burial_class, s.url FROM person_sources ps JOIN people p USING(person_id) JOIN sources s USING(source_id)
        JOIN articles a ON a.source_id=s.source_id WHERE ps.status='verified' AND p.new_from_newspapers=0
        ORDER BY p.person_id, s.published""",
    'vincent-newspaper-overlap.csv': """SELECT p.person_id, p.display_name, v.url AS vincent_url, s.publisher, s.published, s.page, s.url
        FROM person_sources ps JOIN people p USING(person_id) JOIN sources s USING(source_id)
        JOIN person_sources pv ON pv.person_id=p.person_id JOIN sources v ON v.source_id=pv.source_id AND v.source_type='vincent'
        WHERE ps.status='verified' AND s.source_type='newspaper' ORDER BY p.person_id, s.published""",
    'multiple-newspaper-sources.csv': """SELECT p.person_id, p.display_name, count(*) AS newspaper_sources,
        group_concat(s.publisher || ' ' || s.published || ' p.' || s.page, '; ') AS citations
        FROM person_sources ps JOIN people p USING(person_id) JOIN sources s USING(source_id)
        WHERE ps.status='verified' AND s.source_type='newspaper' GROUP BY p.person_id HAVING count(*)>1 ORDER BY 3 DESC""",
    'newspaper-only-memorials.csv': """SELECT p.person_id, p.display_name, p.birth, p.death, p.basis,
        group_concat(s.publisher || ' ' || s.published || ' p.' || s.page, '; ') AS citations
        FROM people p JOIN person_sources ps USING(person_id) JOIN sources s USING(source_id)
        WHERE s.source_type='newspaper' AND ps.status IN ('verified','newspaper only')
          AND NOT EXISTS (SELECT 1 FROM person_sources x JOIN sources y USING(source_id) WHERE x.person_id=p.person_id AND y.source_type='vincent')
        GROUP BY p.person_id ORDER BY p.death""",
    'potential-duplicate-people.csv': """SELECT a.person_id, a.display_name, a.death, b.person_id AS other_id, b.display_name AS other_name
        FROM people a JOIN people b ON a.family=b.family AND a.person_id<b.person_id AND a.death=b.death AND a.death IS NOT NULL
        ORDER BY a.death""",
    'conflicting-evidence.csv': """SELECT m.article_id, m.target, m.reasons, a.name_raw, a.age, a.death_raw, a.published, a.viewer_url
        FROM matches m JOIN articles a USING(article_id) WHERE m.status='conflict' ORDER BY a.published""",
    'burial-place-conflicts.csv': """SELECT p.person_id, p.display_name, p.survey_line, a.burial_class, a.cemetery_raw, a.burial_phrase,
        s.publisher, s.published, s.page, s.url FROM person_sources ps JOIN people p USING(person_id) JOIN sources s USING(source_id)
        JOIN articles a ON a.source_id=s.source_id WHERE ps.status='verified' AND p.survey_line IS NOT NULL
          AND a.burial_class IN ('other_cemetery','holy_rosary_church_burial_elsewhere') ORDER BY s.published""",
    'uncertain-matches.csv': """SELECT m.article_id, m.target, m.status, m.score, m.reasons, a.name_raw, a.published, a.viewer_url
        FROM matches m JOIN articles a USING(article_id) WHERE m.status IN ('probable','uncertain') ORDER BY a.published""",
    'failed-pages.csv': """SELECT page_id, publication, issue_date, status, last_error, viewer_url FROM pages WHERE status NOT IN ('fetched')
        ORDER BY issue_date""",
    'coverage-by-year.csv': """SELECT publication, year, pages_discovered, pages_processed, articles, holy_rosary_notices
        FROM coverage ORDER BY publication, year""",
    'coverage-by-decade.csv': """SELECT publication, (year/10)*10 AS decade, sum(pages_discovered), sum(pages_processed),
        sum(articles), sum(holy_rosary_notices) FROM coverage GROUP BY publication, decade ORDER BY publication, decade""",
    'search-manifest.csv': """SELECT phrase, date_from, date_to, status, result_count, result_pages, pages_done, year_counts
        FROM searches ORDER BY phrase""",
    'article-index.csv': """SELECT article_id, publication, published, page_label, kind, name_raw, age, death_raw, cemetery_raw,
        burial_class, review_status, viewer_url FROM articles ORDER BY published, page_label""",
}


def summary(db, inventory=None):
    one = lambda q, *a: db.execute(q, a).fetchone()[0]
    holy = f"(burial_class IN {HR_SQL})"
    out = dict(
        searched_from=one('SELECT min(issue_date) FROM pages'), searched_to=one('SELECT max(issue_date) FROM pages'),
        search_phrases=one('SELECT count(*) FROM searches'), search_results=one('SELECT sum(result_count) FROM searches'),
        searches_complete=one("SELECT count(*) FROM searches WHERE status='complete'"),
        pages_discovered=one('SELECT count(*) FROM pages'), pages_processed=one("SELECT count(*) FROM pages WHERE status='fetched'"),
        pages_failed=one("SELECT count(*) FROM pages WHERE status IN ('failed','empty')"),
        pages_pending=one("SELECT count(*) FROM pages WHERE status='pending'"),
        legacy_pages=one('SELECT count(*) FROM pages WHERE legacy=1'),
        legacy_processed=one("SELECT count(*) FROM pages WHERE legacy=1 AND status='fetched'"),
        notices=one('SELECT count(*) FROM articles'),
        notices_by_kind=dict(db.execute('SELECT kind, count(*) FROM articles GROUP BY kind')),
        burial_classes=dict(db.execute('SELECT burial_class, count(*) FROM articles GROUP BY burial_class')),
        holy_rosary_notices=one(f'SELECT count(*) FROM articles WHERE {holy}'),
        copies=dict(db.execute('SELECT relation, count(*) FROM copies GROUP BY relation')),
        matches=dict(db.execute('SELECT status, count(*) FROM matches GROUP BY status')),
        notices_by_review=dict(db.execute('SELECT review_status, count(*) FROM articles GROUP BY review_status')),
        people=one('SELECT count(*) FROM people'), people_new=one('SELECT count(*) FROM people WHERE new_from_newspapers=1'),
        people_with_verified_newspaper=one("SELECT count(DISTINCT person_id) FROM person_sources WHERE relation='newspaper' AND status='verified'"),
        people_vincent_and_newspaper=one("""SELECT count(DISTINCT ps.person_id) FROM person_sources ps JOIN person_sources pv USING(person_id)
            WHERE ps.relation='newspaper' AND ps.status='verified' AND pv.relation='vincent'"""),
        people_multiple_newspapers=one("""SELECT count(*) FROM (SELECT person_id FROM person_sources WHERE relation='newspaper'
            AND status='verified' GROUP BY person_id HAVING count(*)>1)"""),
        people_newspaper_without_vincent=one("""SELECT count(DISTINCT person_id) FROM person_sources ps WHERE relation='newspaper'
            AND status IN ('verified','newspaper only') AND NOT EXISTS (SELECT 1 FROM person_sources v WHERE v.person_id=ps.person_id AND v.relation='vincent')"""),
        survey_people_with_newspaper=one("""SELECT count(DISTINCT ps.person_id) FROM person_sources ps JOIN people p USING(person_id)
            WHERE ps.relation='newspaper' AND ps.status='verified' AND p.survey_line IS NOT NULL"""),
        va_people_with_newspaper=one("""SELECT count(DISTINCT ps.person_id) FROM person_sources ps JOIN person_sources pv USING(person_id)
            WHERE ps.relation='newspaper' AND ps.status='verified' AND pv.relation='va'"""),
        unresolved_notices=one("SELECT count(*) FROM articles WHERE review_status IN ('probable','uncertain')"),
        conflicting_notices=one("SELECT count(*) FROM articles WHERE review_status='conflict'"),
        distinct_sources=one('SELECT count(*) FROM sources'), source_links=one('SELECT count(*) FROM person_sources'),
        verified_newspaper_links=one("SELECT count(*) FROM person_sources WHERE relation='newspaper' AND status='verified'"),
        withheld_newspaper_links=one("SELECT count(*) FROM person_sources WHERE relation='newspaper' AND status!='verified'"),
    )
    out['by_decade'] = [dict(zip(('publication', 'decade', 'pages', 'processed', 'notices', 'holy_rosary'), r)) for r in db.execute(
        'SELECT publication, (year/10)*10, sum(pages_discovered), sum(pages_processed), sum(articles), sum(holy_rosary_notices) '
        'FROM coverage GROUP BY 1, 2 ORDER BY 1, 2')]
    if inventory and Path(inventory).exists():
        inv = json.loads(Path(inventory).read_text(encoding='utf-8'))
        out['archive_newspaper_pages'] = sum(v[2] for k, v in inv['home_page_totals'].items() if k not in ('Assessment Rolls', 'Census'))
        out['archive_inventory'] = inv
    return out


def write_reports(database, folder):
    folder.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(database)) as db:
        (folder / 'summary.json').write_text(json.dumps(summary(db, Path(database).parent / 'archive-inventory.json'), indent=1), encoding='utf-8')
        for name, query in REPORT_QUERIES.items():
            cursor = db.execute(query)
            with (folder / name).open('w', encoding='utf-8', newline='') as f:
                out = csv.writer(f)
                out.writerow([d[0] for d in cursor.description])
                out.writerows(cursor)


if __name__ == '__main__':
    print(build())
