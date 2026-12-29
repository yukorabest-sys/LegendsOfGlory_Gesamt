// Localhost → direkter Go-WS (Port 3000).
// Sonst → gleicher Host wie die Seite (IP-Testserver / Domain), Apache proxyt /socket.io/ → :3000.
// Port lokal überschreibbar: window.ArenaWSPort = 3000
window.ArenaWSURL = (function(){
    try {
        var host = window.location && window.location.hostname;
        var isLocal = (host === 'localhost' || host === '127.0.0.1');
        if (isLocal) {
            var port = (typeof window.ArenaWSPort !== 'undefined' && window.ArenaWSPort) ? window.ArenaWSPort : 3000;
            return 'ws://' + host + ':' + port + '/socket.io/';
        }
        if (!host) {
            return 'wss://legendsofglory.de/socket.io/';
        }
        var proto = (window.location && window.location.protocol === 'https:') ? 'wss://' : 'ws://';
        return proto + host + '/socket.io/';
    } catch(e) {
        return 'wss://legendsofglory.de/socket.io/';
    }
})();
window.ArenaWSHTTP = (function(){
    var host = window.location && window.location.hostname;
    var isLocal = (host === 'localhost' || host === '127.0.0.1');
    if (isLocal) {
        var port = (typeof window.ArenaWSPort !== 'undefined' && window.ArenaWSPort) ? window.ArenaWSPort : 3000;
        return 'http://' + host + ':' + port + '/socket.io/';
    }
    if (!host) {
        return 'https://legendsofglory.de/socket.io/';
    }
    var proto = (window.location && window.location.protocol === 'https:') ? 'https://' : 'http://';
    return proto + host + '/socket.io/';
})();
// Basis-URL des Arena-WS-Servers (ohne /socket.io/) – für /debug, /health
window.ArenaWSBase = (function(){
    var u = window.ArenaWSURL || '';
    var base = u.replace(/^wss?/, (u.indexOf('wss') === 0) ? 'https' : 'http').replace(/\/socket\.io\/?.*$/, '');
    var host = window.location && window.location.hostname;
    var isLocal = (host === 'localhost' || host === '127.0.0.1');
    if (base) return base;
    if (isLocal) {
        return 'http://' + host + ':' + ((typeof window.ArenaWSPort !== 'undefined' && window.ArenaWSPort) ? window.ArenaWSPort : 3000);
    }
    if (host) {
        var proto = (window.location && window.location.protocol === 'https:') ? 'https://' : 'http://';
        return proto + host;
    }
    return 'https://legendsofglory.de';
})();
window.ArenaDebugURL = window.ArenaWSBase + '/debug';
