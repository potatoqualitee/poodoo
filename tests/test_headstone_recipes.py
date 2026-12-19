import unittest

from scripts.headstone_recipes import test


class HeadstoneRecipeTests(unittest.TestCase):
    def test_synthetic_catalog(self):
        # Private fields and low-confidence plots never reach the recipes.
        test()
