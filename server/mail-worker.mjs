import mail from './correction-mail.mjs'
import directory from '../world/generated/mail-directory.json' with { type: 'json' }

export default {
  scheduled(event, { CORRECTIONS, MAIL, CORRECTION_RECIPIENT }) {
    return mail.scheduled(event, { CORRECTIONS, MAIL, CORRECTION_RECIPIENT, directory })
  }
}
