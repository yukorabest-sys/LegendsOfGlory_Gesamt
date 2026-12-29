from pathlib import Path
from tempfile import TemporaryDirectory
from copy import deepcopy
import json
import unittest
from maps import MapStore,HERE
from game import Game

class MapTests(unittest.TestCase):
    def setUp(self):
        self.temp=TemporaryDirectory();self.root=Path(self.temp.name)
        (self.root/'captured/maps').mkdir(parents=True)
        self.original=(HERE/'captured/maps/156.json').read_bytes()
        (self.root/'captured/maps/156.json').write_bytes(self.original)
        self.store=MapStore(self.root)

    def tearDown(self):self.temp.cleanup()

    def test_edit_survives_restart_and_preserves_original(self):
        data=self.store.read(156);data['trees'][0]['pos_x']=12.5
        self.store.save(156,data)
        restarted=MapStore(self.root)
        self.assertEqual(restarted.read(156,True)['trees'][0]['pos_x'],12.5)
        self.assertEqual((self.root/'captured/maps/156.json').read_bytes(),self.original)
        self.assertTrue(restarted.listing()[0]['has_copy'])

    def test_bad_edits_leave_saved_copy_unchanged(self):
        data=self.store.read(156);self.store.save(156,data)
        saved=(self.root/'map_copies/156.json').read_bytes()
        for update in (lambda d:d['trees'][0].update(pos_x=float('nan')),
                       lambda d:d.update(arena_id=106),
                       lambda d:d['trees'][0].update(model_path='../../savegame.json'),
                       lambda d:d['enemies'].append(deepcopy(d['enemies'][0]))):
            broken=deepcopy(data);update(broken)
            with self.assertRaises(ValueError):self.store.save(156,broken)
            self.assertEqual((self.root/'map_copies/156.json').read_bytes(),saved)
        self.assertEqual((self.root/'captured/maps/156.json').read_bytes(),self.original)

    def test_unknown_map_cannot_create_or_replace_original(self):
        with self.assertRaises(ValueError):self.store.save(999,self.store.read(156))
        with self.assertRaises(ValueError):self.store.read('../savegame')

    def test_preview_commands_do_not_write_or_change_state(self):
        path=self.root/'save.json';game=Game(path);before=path.read_bytes()
        result=game.command('buy',{'item_id':2},commit=False)
        self.assertTrue(result['success']);self.assertEqual(path.read_bytes(),before)
        self.assertNotIn('2',game.state['inventory'])

    def test_captured_enemy_ids_are_accepted_once_per_respawn(self):
        game=Game(self.root/'save.json');data=MapStore().read(156)
        self.assertTrue(game.command('enter',{'map_id':156})['success'])
        enemy=data['enemies'][0]
        result=game.command('kill_enemy',{'enemy_id':enemy['id']})
        self.assertTrue(result['success']);self.assertEqual(result['sp_gain'],float(enemy['sp_reward']))
        retry=game.command('kill_enemy',{'enemy_id':enemy['id']})
        self.assertTrue(retry['duplicate_kill_ignored']);self.assertEqual(retry['sp_gain'],0)
        self.assertFalse(game.command('kill_enemy',{'enemy_id':100})['success'])

    def test_available_arena_list_uses_captured_league_and_all_maps(self):
        store=MapStore();data=store.arena_list()
        self.assertEqual({row['id'] for row in data['arenas']},set(store.ids()))
        self.assertEqual(len(data['arenas']),7)
        self.assertTrue(all(row['league_id']==data['league_id'] for row in data['arenas']))

    def test_soft_switch_rewards_use_destination_map_and_preview_preserves_save(self):
        game=Game(self.root/'save.json');game.command('enter',{'map_id':156})
        before=game.path.read_bytes()
        preview=game.command('arena_switch_bundle',{'current_arena_id':143},commit=False)
        self.assertTrue(preview['success']);self.assertEqual(game.path.read_bytes(),before)
        self.assertEqual(game.state['map_id'],156)
        result=game.command('arena_switch_bundle',{'current_arena_id':143,'current_protection':12000})
        self.assertTrue(result['success']);self.assertEqual(game.state['map_id'],143)
        self.assertEqual(game.state['hp'],12000)
        enemy=MapStore().read(143)['enemies'][0]
        result=game.command('kill_enemy',{'enemy_id':enemy['id']})
        self.assertTrue(result['success']);self.assertEqual(result['sp_gain'],float(enemy['sp_reward']))
        before=game.path.read_bytes()
        self.assertFalse(game.command('arena_switch_bundle',{'current_arena_id':999999})['success'])
        self.assertEqual(game.path.read_bytes(),before)

if __name__=='__main__':unittest.main()
