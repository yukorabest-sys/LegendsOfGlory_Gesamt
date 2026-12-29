"""Start this desktop copy; reuse only a server for the same project."""
from pathlib import Path
from urllib.request import urlopen
import json,sys,threading,webbrowser,runpy,socket

HERE=Path(__file__).resolve().parent
chosen=None
for port in range(8766,8796):
    try:
        with urlopen(f'http://127.0.0.1:{port}/local-status',timeout=.4) as response:
            state=json.load(response)
        if state.get('local') and Path(state.get('project_root','')).resolve()==HERE:
            webbrowser.open(f'http://127.0.0.1:{port}/index.php?page=lager')
            print('Diese Desktop-Fassung läuft bereits. Browser geöffnet.')
            raise SystemExit(0)
    except (OSError,ValueError):pass
    with socket.socket() as probe:
        try:probe.bind(('127.0.0.1',port))
        except OSError:continue
    chosen=port;break
if chosen is None:raise SystemExit('Kein freier lokaler Port zwischen 8766 und 8795.')
url=f'http://127.0.0.1:{chosen}/index.php?page=lager'
print('Desktop-Fassung: '+url,flush=True)
threading.Timer(1.5,lambda:webbrowser.open(url)).start()
sys.argv=[str(HERE/'server.py'),'--port',str(chosen)]
runpy.run_path(sys.argv[0],run_name='__main__')
