#!/usr/bin/env python3
"""SEC-NOTIF-A static guardrails; does not replace HTTP/JWT or SMTP tests."""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
edge = (ROOT / 'supabase/functions/procesar-notificaciones/index.ts').read_text(encoding='utf-8')
app = (ROOT / 'app.js').read_text(encoding='utf-8')
maintenance = (ROOT / 'supabase/functions/mantenimiento-programado/index.ts').read_text(encoding='utf-8')
index = (ROOT / 'index.html').read_text(encoding='utf-8')
version = (ROOT / 'version.json').read_text(encoding='utf-8')
sw = (ROOT / 'sw.js').read_text(encoding='utf-8')

checks = {
    'Edge solo POST': 'if (req.method !== "POST")' in edge,
    'Edge exige CRON_SECRET': 'if (!cronSecret)' in edge and 'req.headers.get("x-cron-secret") !== cronSecret' in edge,
    'Autorizacion previa a recursos admin': edge.index('req.headers.get("x-cron-secret") !== cronSecret') < edge.index('createClient('),
    'Sin ruta JWT de usuario': 'admin.auth.getUser(' not in edge and 'mis_capacidades' not in edge,
    'Sin CORS publico': 'Access-Control-Allow-Origin' not in edge,
    'Mantenimiento delega correo al Cron independiente': 'functions/v1/procesar-notificaciones' not in maintenance and 'cron-notificaciones' in maintenance,
    'Frontend sin invocacion directa': 'tryProcessNotifications' not in app and "functions.invoke('procesar-notificaciones'" not in app,
    'Frontend conserva RPC de correcciones': "await updateRemoteInscriptionState(v,'devuelta_familia'" in app and "sb.rpc('perf01a_cambiar_estado_inscripcion_autorizado_v2'" in app and "p_observaciones:observaciones" in app,
    'Frontend conserva RPC de RRMM': "sb.rpc(fn,args)" in app and "'cancelar_cita_rrmm'" in app,
    'UI no afirma envio SMTP inmediato en RRMM': 'Los avisos aplicables se procesarán automáticamente' in app,
    'Version frontend coherente': all(__import__('json').loads(version)['version'] in f for f in (app, index, sw)),
}
for name, passed in checks.items():
    print(('PASS' if passed else 'FAIL') + '  ' + name)
if not all(checks.values()):
    raise SystemExit(1)
print(f'PASS  {len(checks)} guardrails estaticos; pruebas runtime/SMTP pendientes')
