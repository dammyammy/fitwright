import { execFile } from 'node:child_process';

const SERVICE = 'fitwright';
const ACCOUNT = 'provider';
const RUN_TIMEOUT = 10_000;
const MAX_OUTPUT = 1024 * 1024;

export class KeychainError extends Error {
  constructor(message) {
    super(message);
    this.name = 'KeychainError';
  }
}

function run(command, args, input = undefined) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      command,
      args,
      { encoding: 'utf8', maxBuffer: MAX_OUTPUT, timeout: RUN_TIMEOUT },
      (error, stdout, stderr) => {
        if (error) {
          error.stdout = stdout;
          error.stderr = stderr;
          reject(error);
          return;
        }
        resolve({ stdout, stderr });
      },
    );
    if (child.stdin) {
      child.stdin.on('error', () => {});
      if (input !== undefined) child.stdin.end(input);
      else child.stdin.end();
    }
  });
}

function trimLine(text) {
  return String(text || '').replace(/\r?\n$/, '');
}

function notFound(error) {
  const text = `${error && error.stderr ? error.stderr : ''} ${error && error.stdout ? error.stdout : ''} ${error && error.message ? error.message : ''}`;
  return /could not find secret|not found|no such secret|no matching secret/i.test(text);
}

function missing(error) {
  return Boolean(error && (error.code === 'ENOENT' || /not found|no such file/i.test(error.message || '')));
}

export function createMemoryKeychain(initial = null) {
  let value = initial === null || initial === undefined ? null : String(initial);
  let persistent = true;
  const calls = [];
  return {
    name: 'memory',
    calls,
    async read() {
      calls.push({ op: 'read' });
      return value === null ? null : { value, persistent };
    },
    async write(next) {
      calls.push({ op: 'write', value: String(next) });
      value = String(next);
      persistent = true;
      return { persistent };
    },
    async remove() {
      calls.push({ op: 'remove' });
      const removed = value !== null;
      value = null;
      return { removed, persistent };
    },
  };
}

const PY_HELPER = String.raw`
import dbus
import json
import sys

SERVICE = 'org.freedesktop.secrets'
ROOT = '/org/freedesktop/secrets'

def iface(bus, path, name):
    return dbus.Interface(bus.get_object(SERVICE, path), name)

def props(bus, path):
    return iface(bus, path, 'org.freedesktop.DBus.Properties')

def unlock_service(svc, paths):
    if not paths:
        return
    unlocked, prompt = svc.Unlock(dbus.Array([dbus.ObjectPath(str(p)) for p in paths], signature='o'))
    if str(prompt) != '/':
        raise RuntimeError('Unlock your OS keyring and try again.')

def open_session(bus):
    svc = iface(bus, ROOT, 'org.freedesktop.Secret.Service')
    session = svc.OpenSession('plain', dbus.String(''))[1]
    return svc, session

def collection_path(bus, svc):
    default = svc.ReadAlias('default')
    if str(default) != '/':
        return str(default), True
    collections = props(bus, ROOT).Get('org.freedesktop.Secret.Service', 'Collections')
    for path in collections:
        label = ''
        try:
            label = str(props(bus, str(path)).Get('org.freedesktop.Secret.Collection', 'Label')).lower()
        except Exception:
            label = ''
        if label in ('login', 'default'):
            return str(path), True
    for path in collections:
        if str(path).endswith('/session'):
            return str(path), False
    raise RuntimeError('No OS keyring collection is available.')

def search(bus, svc, attrs):
    items, locked = svc.SearchItems(attrs)
    if locked:
        unlock_service(svc, locked)
        items, locked = svc.SearchItems(attrs)
        if locked:
            raise RuntimeError('Unlock your OS keyring and try again.')
    return items

def item_secret(bus, session, path):
    item = iface(bus, str(path), 'org.freedesktop.Secret.Item')
    sec = item.GetSecret(session)
    return bytes(sec[2]).decode('utf-8')

def run():
    op = sys.argv[1]
    attrs = dbus.Dictionary({'service': sys.argv[2], 'account': sys.argv[3]}, signature='ss')
    bus = dbus.SessionBus()
    svc, session = open_session(bus)
    coll_path, persistent = collection_path(bus, svc)
    if op == 'get':
        items = search(bus, svc, attrs)
        if not items:
            return {'found': False, 'persistent': persistent}
        return {'found': True, 'value': item_secret(bus, session, items[0]), 'persistent': persistent}
    if op == 'set':
        value = sys.stdin.read()
        unlock_service(svc, [coll_path])
        coll = iface(bus, coll_path, 'org.freedesktop.Secret.Collection')
        item_props = dbus.Dictionary({
            'org.freedesktop.Secret.Item.Label': dbus.String('Fitwright provider'),
            'org.freedesktop.Secret.Item.Attributes': attrs,
        }, signature='sv')
        secret = dbus.Struct((
            session,
            dbus.Array([], signature='y'),
            dbus.Array(list(value.encode('utf-8')), signature='y'),
            'text/plain',
        ), signature='oayays')
        item, prompt = coll.CreateItem(item_props, secret, True)
        if str(prompt) != '/':
            raise RuntimeError('Unlock your OS keyring and try again.')
        return {'persistent': persistent}
    if op == 'remove':
        items = search(bus, svc, attrs)
        for path in items:
            item = iface(bus, str(path), 'org.freedesktop.Secret.Item')
            prompt = item.Delete()
            if str(prompt) != '/':
                raise RuntimeError('Unlock your OS keyring and try again.')
        return {'removed': bool(items), 'persistent': persistent}
    raise RuntimeError('Unsupported keychain operation.')

try:
    print(json.dumps(run()))
except Exception as exc:
    sys.stderr.write(str(exc))
    sys.exit(1)
`;

async function pythonCall(op, value) {
  const args = ['-c', PY_HELPER, op, SERVICE, ACCOUNT];
  const { stdout } = await run('python3', args, op === 'set' ? value : undefined);
  const data = JSON.parse(trimLine(stdout) || '{}');
  if (op === 'get') {
    if (!data.found) return null;
    return { value: data.value, persistent: data.persistent !== false };
  }
  if (op === 'set') return { persistent: data.persistent !== false };
  return { removed: Boolean(data.removed), persistent: data.persistent !== false };
}

async function secretToolCall(op, value) {
  if (op === 'get') {
    const { stdout } = await run('secret-tool', ['lookup', 'service', SERVICE, 'account', ACCOUNT]);
    return { value: trimLine(stdout), persistent: true };
  }
  if (op === 'set') {
    await run(
      'secret-tool',
      ['store', '--label=Fitwright', 'service', SERVICE, 'account', ACCOUNT],
      value,
    );
    return { persistent: true };
  }
  await run('secret-tool', ['clear', 'service', SERVICE, 'account', ACCOUNT]);
  return { removed: true, persistent: true };
}

function linuxError(pythonError, toolError) {
  if (missing(pythonError) && missing(toolError))
    return new KeychainError(
      'No OS credential store is available. Install secret-tool or python3-dbus with a Secret Service provider such as GNOME Keyring or KWallet, then try again.',
    );
  const detail = [pythonError, toolError]
    .map((error) => (error && error.stderr ? String(error.stderr).trim() : ''))
    .find(Boolean);
  if (detail && /unlock|locked/i.test(detail))
    return new KeychainError('The OS credential store is locked. Unlock your keyring and try again.');
  return new KeychainError(
    'Fitwright could not access the OS credential store. Unlock a system keyring (such as GNOME Keyring or KWallet) and try again.',
  );
}

async function linuxCall(op, value) {
  let pythonError = null;
  let toolError = null;
  try {
    return await pythonCall(op, value);
  } catch (error) {
    pythonError = error;
  }
  try {
    const out = await secretToolCall(op, value);
    if (op === 'get' && !out.value) return null;
    return out;
  } catch (error) {
    toolError = error;
    if (op === 'get' && notFound(error)) return null;
  }
  throw linuxError(pythonError, toolError);
}

function macKeychain() {
  return {
    name: 'macos-keychain',
    async read() {
      try {
        const { stdout } = await run('security', [
          'find-generic-password',
          '-s',
          SERVICE,
          '-a',
          ACCOUNT,
          '-w',
        ]);
        return { value: trimLine(stdout), persistent: true };
      } catch (error) {
        if (error && error.code === 44) return null;
        throw new KeychainError('Fitwright could not read the macOS Keychain.');
      }
    },
    async write(value) {
      try {
        await run(
          'security',
          ['add-generic-password', '-U', '-s', SERVICE, '-a', ACCOUNT, '-w'],
          `${value}\n`,
        );
        return { persistent: true };
      } catch {
        throw new KeychainError('Fitwright could not save to the macOS Keychain.');
      }
    },
    async remove() {
      try {
        await run('security', ['delete-generic-password', '-s', SERVICE, '-a', ACCOUNT]);
        return { removed: true, persistent: true };
      } catch (error) {
        if (error && error.code === 44) return { removed: false, persistent: true };
        throw new KeychainError('Fitwright could not remove the key from the macOS Keychain.');
      }
    },
  };
}

const WINDOWS_SCRIPT = `
$ErrorActionPreference = 'Stop'
$mode = $env:FITWRIGHT_KEYCHAIN_OP
$target = $env:FITWRIGHT_KEYCHAIN_TARGET
$user = $env:FITWRIGHT_KEYCHAIN_USER
$vaultType = [Windows.Security.Credentials.PasswordVault, Windows.Security.Credentials, ContentType=WindowsRuntime]
$vault = New-Object $vaultType
if ($mode -eq 'get') {
  try {
    $cred = $vault.Retrieve($target, $user)
    $cred.RetrievePassword()
    [Console]::Out.Write($cred.Password)
  } catch {
    exit 44
  }
} elseif ($mode -eq 'set') {
  $secret = [Console]::In.ReadToEnd()
  try { $vault.Remove($vault.Retrieve($target, $user)) } catch {}
  $cred = New-Object Windows.Security.Credentials.PasswordCredential($target, $user, $secret)
  $vault.Add($cred)
} elseif ($mode -eq 'remove') {
  try {
    $vault.Remove($vault.Retrieve($target, $user))
  } catch {
    exit 44
  }
}
`;

function windowsKeychain() {
  const encoded = Buffer.from(WINDOWS_SCRIPT, 'utf16le').toString('base64');
  const env = { ...process.env, FITWRIGHT_KEYCHAIN_TARGET: SERVICE, FITWRIGHT_KEYCHAIN_USER: ACCOUNT };
  return {
    name: 'windows-credential-manager',
    async read() {
      try {
        const out = await new Promise((resolve, reject) => {
          const child = execFile(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
            {
              encoding: 'utf8',
              maxBuffer: MAX_OUTPUT,
              timeout: RUN_TIMEOUT,
              env: { ...env, FITWRIGHT_KEYCHAIN_OP: 'get' },
            },
            (error, stdout, stderr) => {
              if (error) {
                error.stdout = stdout;
                error.stderr = stderr;
                reject(error);
                return;
              }
              resolve({ stdout });
            },
          );
          child.stdin.on('error', () => {});
          child.stdin.end();
        });
        return { value: trimLine(out.stdout), persistent: true };
      } catch (error) {
        if (error && error.code === 44) return null;
        throw new KeychainError('Fitwright could not read Windows Credential Manager.');
      }
    },
    async write(value) {
      try {
        await new Promise((resolve, reject) => {
          const child = execFile(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
            {
              encoding: 'utf8',
              maxBuffer: MAX_OUTPUT,
              timeout: RUN_TIMEOUT,
              env: { ...env, FITWRIGHT_KEYCHAIN_OP: 'set' },
            },
            (error, stdout, stderr) => {
              if (error) {
                error.stdout = stdout;
                error.stderr = stderr;
                reject(error);
                return;
              }
              resolve({ stdout });
            },
          );
          child.stdin.on('error', () => {});
          child.stdin.end(value);
        });
        return { persistent: true };
      } catch {
        throw new KeychainError('Fitwright could not save to Windows Credential Manager.');
      }
    },
    async remove() {
      try {
        await new Promise((resolve, reject) => {
          const child = execFile(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded],
            {
              encoding: 'utf8',
              maxBuffer: MAX_OUTPUT,
              timeout: RUN_TIMEOUT,
              env: { ...env, FITWRIGHT_KEYCHAIN_OP: 'remove' },
            },
            (error, stdout, stderr) => {
              if (error) {
                error.stdout = stdout;
                error.stderr = stderr;
                reject(error);
                return;
              }
              resolve({ stdout });
            },
          );
          child.stdin.on('error', () => {});
          child.stdin.end();
        });
        return { removed: true, persistent: true };
      } catch (error) {
        if (error && error.code === 44) return { removed: false, persistent: true };
        throw new KeychainError('Fitwright could not remove the key from Windows Credential Manager.');
      }
    },
  };
}

export function platformKeychain(platform = process.platform) {
  if (platform === 'darwin') return macKeychain();
  if (platform === 'win32') return windowsKeychain();
  return {
    name: 'linux-secret-service',
    async read() {
      const out = await linuxCall('get');
      return out && out.value !== undefined && out.value !== null
        ? { value: out.value, persistent: out.persistent !== false }
        : null;
    },
    async write(value) {
      const out = await linuxCall('set', value);
      return { persistent: out.persistent !== false };
    },
    async remove() {
      const out = await linuxCall('remove');
      return { removed: Boolean(out.removed), persistent: out.persistent !== false };
    },
  };
}
