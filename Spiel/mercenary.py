"""Local contracts using the rates preserved in the original preview code."""
from pathlib import Path
import json,math,time,random
RULES_PATH=Path(__file__).parent/'captured/mercenary-rules.json'

def quote(state,hours,arena_id,kind,currency,focus='',sp_enabled=True):
    rules=json.loads(RULES_PATH.read_text(encoding='utf-8'));cfg=rules['rates'];training=state.get('merc_training',0)
    arena=next((a for a in rules['arenas'] if a['id']==arena_id),None)
    if not arena:raise ValueError('Diese Arena ist für den Söldner nicht vorhanden.')
    # charFactor() and both preview equations are copied from the saved UI.
    level=1+sum(state['sp']>=x for x in (15.13,30.48,46.22,62.2,78.5,95.2,112.3,129.8,147.7))
    strength=10;cf=(.75+min(250,level)/250*.5)*min(1.35,.85+math.log10(strength)*.25)
    eff=cfg['efficiency_pct']/100;mult=1+training*rules['training']['bonus_per_level_pct']/100
    units=math.floor(cfg['crates_per_hour' if kind=='crates' else 'kills_per_hour']*cfg['damage_factor']*cf*eff*hours+.5)
    result=dict(units=units,silver=0,gold=0,sp=0)
    if kind=='crates':
        crate=arena['crates'];lo=crate[currency+'_min'];hi=crate[currency+'_max']
        result[currency]=round(units*random.uniform(lo,hi)*mult,2)
    elif sp_enabled:
        focus_mult=1+cfg['sp_focus_sp_boost_pct']/100 if focus=='sp' else 1
        result['sp']=round(units*arena['sp']['avg_sp']*eff*random.uniform(.85,1.15)*focus_mult*mult,2)
    return result

def training_cost(current,target):
    cfg=json.loads(RULES_PATH.read_text(encoding='utf-8'))['training'];maximum=cfg['max_level']
    def cost(first,total,level):
        step=((2*total/maximum)-(2*first))/(maximum-1)
        rounded=lambda n:max(0,math.floor(first+(n-1)*step+.5))
        return rounded(level) if level<maximum else max(0,total-sum(rounded(i) for i in range(1,maximum)))
    return {currency:sum(cost(cfg[currency+'_at_1'],cfg[currency+'_at_max'],i) for i in range(current+1,target+1)) for currency in ('gold','silver')}
