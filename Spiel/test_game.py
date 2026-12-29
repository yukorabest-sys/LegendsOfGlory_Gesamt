"""Run with: python -m unittest test_game.py (no external dependencies)."""
import json
from pathlib import Path
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from game import Game

class GameTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.path=Path(self.tmp.name)/'save.json';self.game=Game(self.path)
    def tearDown(self):self.tmp.cleanup()
    def run_action(self,action,**kw):
        result=self.game.command(action,kw);self.assertTrue(result['success'],result);return result
    def test_purchase_equip_upgrade_sell_and_reload(self):
        start=self.game.view()['silver']
        self.run_action('buy',item_id=2);self.run_action('equip',item_id=2)
        self.run_action('upgrade',item_id=2)
        v=Game(self.path).view()
        self.assertEqual(v['weapon'],2);self.assertEqual(v['active_weapon']['level'],2)
        self.assertEqual(v['silver'],start-650-87)
        self.assertFalse(self.game.command('sell',dict(item_id=2))['success'])
        self.run_action('equip',item_id=1);self.run_action('sell',item_id=2)
        self.assertNotIn('2',self.game.view()['inventory'])
    def test_invalid_transactions_leave_save_unchanged(self):
        original=self.path.read_bytes()
        for action,args in [('buy',dict(item_id=1)),('buy',dict(item_id=2,quantity=-1)),('equip',dict(item_id=9)),('deposit',dict(amount=-100)),('deposit',dict(amount=1.5)),('withdraw',dict(amount=100)),('upgrade',dict(item_id=99)),('train',dict(tier=3)),('save_protection',dict(current_protection='nan')),('unknown',{})]:
            self.assertFalse(self.game.command(action,args)['success'],(action,args))
            self.assertEqual(original,self.path.read_bytes())
    def test_bank_conserves_money(self):
        start=self.game.view()['silver'];self.run_action('deposit',amount=1000);self.run_action('withdraw',amount=250)
        v=self.game.view();self.assertEqual(v['bank'],750);self.assertEqual(v['silver']+v['bank'],start)
    def test_reward_retry_and_claim_are_idempotent(self):
        self.run_action('enter')
        start=self.game.view()['silver']
        for id in range(100,105):self.run_action('kill_enemy',enemy_id=id)
        duplicate=self.run_action('kill_enemy',enemy_id=100)
        self.assertTrue(duplicate['duplicate_kill_ignored']);self.assertEqual(self.game.view()['kills'],5)
        self.run_action('claim',mission='kills')
        self.assertFalse(self.game.command('claim',dict(mission='kills'))['success'])
        self.assertEqual(self.game.view()['silver'],start+5*60+500)
    def test_alloy_skill_and_health_survive_restart(self):
        self.run_action('enter');self.run_action('use_alloy',type='fire');self.run_action('alloy_hit_batch',hits=3)
        self.run_action('skill_try_use');self.assertFalse(self.game.command('skill_try_use')['success'])
        self.run_action('save_protection',current_protection=1000);self.run_action('heal_potion')
        v=Game(self.path).view()
        self.assertEqual(v['hp'],7230);self.assertEqual(v['heal'],2)
        self.assertEqual(v['alloy']['hits_left'],9);self.assertEqual(v['fire'],49);self.assertEqual(v['skill_uses'],2)
    def test_concurrent_purchase_does_not_double_charge(self):
        with ThreadPoolExecutor(max_workers=8) as pool:
            results=list(pool.map(lambda _:self.game.command('buy',dict(item_id=2)),range(8)))
        self.assertEqual(sum(r['success'] for r in results),1)
        self.assertEqual(self.game.view()['silver'],20181-650)
        self.assertEqual(json.loads(self.path.read_text())['silver'],20181-650)
    def test_training_and_armor_change_maximum_health(self):
        self.run_action('train',tier=2);self.assertEqual(self.game.view()['max_hp'],35600)
        self.run_action('upgrade',item_id=10);self.assertEqual(self.game.view()['max_hp'],39160)
        self.run_action('character',character='magnus');self.assertEqual(Game(self.path).view()['character'],'magnus')

if __name__=='__main__':unittest.main()
