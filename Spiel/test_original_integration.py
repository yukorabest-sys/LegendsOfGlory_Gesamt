from pathlib import Path
from tempfile import TemporaryDirectory
from copy import deepcopy
import json,time,unittest
from game import Game
from maps import MapStore,HERE
from editor_api import load_editor,save_editor
from original_pages import original_page

class OriginalIntegrationTests(unittest.TestCase):
    def setUp(self):self.tmp=TemporaryDirectory();self.root=Path(self.tmp.name);self.game=Game(self.root/'save.json')
    def tearDown(self):self.tmp.cleanup()
    def ok(self,action,**fields):
        result=self.game.command(action,fields);self.assertTrue(result['success'],result);return result

    def test_consumable_purchase_and_belt_survive_restart(self):
        before=self.game.view()['silver'];self.ok('shop_buy',item_id=79,amount=2)
        self.assertEqual(self.game.view()['silver'],before-750)
        self.ok('belt_assign',item_id=79,slot=2)
        self.ok('belt_assign',item_id=79,slot=3)
        state=Game(self.game.path).view()
        self.assertEqual(state['shop_stock']['79'],2);self.assertIsNone(state['belt'][1])
        self.assertEqual(state['belt'][2],dict(item_id=79,quantity=2))

    def test_original_weapon_price_and_inventory_id(self):
        self.ok('shop_buy',item_id=90)
        state=Game(self.game.path).view();self.assertEqual(state['silver'],20181-10875)
        self.assertEqual(state['active_weapon']['source_id'],90)
        self.assertEqual(state['active_weapon']['name'],'Kampfbeil')
        before=self.game.path.read_bytes();self.assertFalse(self.game.command('shop_buy',dict(item_id=90))['success'])
        self.assertEqual(self.game.path.read_bytes(),before)

    def test_belt_healing_consumes_only_on_success_and_persists(self):
        self.ok('shop_buy',item_id=79,amount=2);self.ok('belt_assign',item_id=79,slot=2)
        self.assertFalse(self.game.command('use_item',dict(inventory_id=20079,belt_slot=2,current_protection=17800))['success'])
        self.assertEqual(self.game.view()['shop_stock']['79'],2)
        result=self.ok('use_item',inventory_id=20079,belt_slot=2,current_protection=1000)
        self.assertEqual(result['effect'],'heal');self.assertEqual(result['new_protection'],9900)
        self.assertEqual(result['slot_remaining'],1);self.assertEqual(Game(self.game.path).view()['shop_stock']['79'],1)

    def test_target_selection_and_cancel_do_not_consume_items(self):
        self.game.state['gold']=1000;self.ok('shop_buy',item_id=59);self.ok('belt_assign',item_id=59,slot=2)
        result=self.ok('use_item',inventory_id=20059,belt_slot=2)
        self.assertEqual(result['effect'],'apply_net_select');self.assertFalse(result['consumed'])
        self.ok('use_item',net_cancel=1)
        self.assertEqual(self.game.view()['shop_stock']['59'],1);self.assertEqual(self.game.view()['heal'],3)

    def test_gold_and_silver_prices_do_not_mix(self):
        before=self.game.path.read_bytes();self.assertFalse(self.game.command('shop_buy',dict(item_id=1))['success'])
        self.assertEqual(self.game.path.read_bytes(),before)
        self.game.state['gold']=10000;self.ok('shop_buy',item_id=1)
        self.assertEqual(self.game.view()['gold'],2500);self.assertEqual(self.game.view()['silver'],20181)

    def test_belt_respects_ownership_and_nine_item_limit(self):
        before=self.game.path.read_bytes();self.assertFalse(self.game.command('belt_assign',dict(item_id=79,slot=1))['success'])
        self.assertEqual(self.game.path.read_bytes(),before)
        self.ok('shop_buy',item_id=48,amount=10);self.ok('belt_assign',item_id=48,slot=2)
        self.assertEqual(self.game.view()['belt'][1]['quantity'],9)
        self.assertIsNone(self.game.view()['belt'][0])
        self.assertEqual(self.game.view()['shop_stock']['48'],13)

    def test_fractional_gold_exchange_and_profile_persistence(self):
        self.game.state['gold']=5;before=self.game.view()['silver']
        self.ok('exchange_gold_silver',gold_amount=.25)
        self.ok('update_text',profile_text='Mein Gladiator')
        state=Game(self.game.path).view();self.assertEqual(state['gold'],4.75)
        self.assertEqual(state['silver'],before+2.5);self.assertEqual(state['profile_text'],'Mein Gladiator')

    def test_dead_gladiator_must_heal_before_entering_a_captured_arena(self):
        self.ok('save_protection',current_protection=0)
        before=self.game.path.read_bytes()
        blocked=self.game.command('enter',dict(map_id=156))
        self.assertFalse(blocked['success']);self.assertIn('Heile',blocked['message'])
        self.assertEqual(self.game.path.read_bytes(),before)
        silver=self.game.view()['silver'];sessions=self.game.view()['sessions']
        self.ok('heal');self.ok('enter',map_id=156)
        state=Game(self.game.path).view()
        self.assertEqual(state['hp'],state['max_hp']);self.assertEqual(state['silver'],silver-178)
        self.assertEqual(state['sessions'],sessions+1);self.assertEqual(state['map_id'],156)

    def test_mercenary_contract_can_only_be_collected_once(self):
        self.ok('merc_start',arena_id=156,duration_hours=1,contract_type='crates',crate_loot_type='silver')
        self.assertFalse(self.game.command('merc_collect')['success'])
        contract=self.game.state['merc_contract'];reward=contract['reward']['silver'];contract['end']=time.time()-1
        before=self.game.view()['silver'];self.ok('merc_collect')
        self.assertEqual(self.game.view()['silver'],before+reward)
        self.assertFalse(self.game.command('merc_collect')['success'])

    def test_mission_reward_is_validated_and_idempotent(self):
        self.ok('mission_start',mission_id=1);self.assertFalse(self.game.command('mission_claim')['success'])
        self.game.state['crates']+=3;before=self.game.view()['silver'];self.ok('mission_claim')
        self.assertEqual(self.game.view()['silver'],before+500)
        self.assertFalse(self.game.command('mission_claim')['success'])

    def test_editor_roundtrip_preserves_original_and_extra_fields(self):
        original=(HERE/'captured/maps/156.json').read_bytes();folder=self.root/'captured/maps';folder.mkdir(parents=True)
        (folder/'156.json').write_bytes(original);store=MapStore(self.root)
        loaded=load_editor(store,156)['arena'];objects=json.loads(loaded['objects_data'])
        objects[0]['x']=14.5
        result=save_editor(store,dict(arena_id=156,name=loaded['arena_name'],texture=loaded['floor_texture'],objects=objects,enemies=loaded['enemies'],crates=loaded['crates']))
        self.assertTrue(result['success']);copy=store.read(156,True)
        self.assertEqual(copy['trees'][0]['pos_x'],14.5)
        self.assertEqual(copy['enemies'],loaded['enemies'])
        self.assertEqual((folder/'156.json').read_bytes(),original)

    def test_every_saved_main_page_and_category_is_routed(self):
        state=self.game.view()
        for page in ('lager','liga','bank','katakomben','rank','hilfe','soeldner','auktionshaus','editor'):
            data=original_page(page,state);self.assertIsNotNone(data,page)
            self.assertNotIn(b'__ORIGINAL_LOCAL_JSON__',data)
            self.assertNotIn(b'<div class="header-logo-container">',data)
        for category in ('gold_waffen','gold_ruestung','platin_waffen','platin_ruestung','items','silber_waffen','silber_ruestung','gladiatoren'):
            data=original_page('markt',state,dict(cat=category));self.assertIn(b'market-tabs',data,category)

if __name__=='__main__':unittest.main()
