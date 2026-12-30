#!/usr/bin/env python3
"""شبیه‌ساز ssh برای git — با paramiko (محیط بدون openssh).

git با core.sshCommand این اسکریپت را مثل ssh صدا می‌زند:
  git-ssh.py [-p PORT] [-o ...] [-i ...] [-T] user@host "remote command"

کلید: ~/.ssh/id_ed25519_gitlab — پس از ثبت عمومی‌اش در گیت‌لب (Deploy Key با دسترسی نوشتن)
پوش از طریق remote «gitlab» کار می‌کند:
  git -c core.sshCommand="python3 /home/z/my-project/scripts/dev/git-ssh.py" push gitlab main
"""
import os, sys, threading
import paramiko

KEY = '/home/z/my-project/scripts/attic/ssh/id_ed25519_gitlab'

def main(argv):
    port = 22
    user = 'git'
    host = None
    command = None
    i = 0
    while i < len(argv):
        a = argv[i]
        if a in ('-p', '-P'):
            port = int(argv[i + 1]); i += 2; continue
        if a.startswith('-p') and a[2:].isdigit():
            port = int(a[2:]); i += 1; continue
        if a in ('-o', '-i', '-F'):
            i += 2; continue          # نادیده‌گرفتن گزینه‌های اضافی git
        if a.startswith('-o') or a.startswith('-i'):
            i += 1; continue
        if a in ('-T', '-q', '-v', '-x', '-C'):
            i += 1; continue          # پرچم‌های بدون آرگومان
        if a.startswith('-'):
            i += 1; continue          # هر پرچم ناشناخته دیگر
        if host is None and '@' in a and command is None:
            user, host = a.split('@', 1); i += 1; continue
        if host is None and command is None:
            host = a; i += 1; continue
        command = a if command is None else command + ' ' + a
        i += 1
    if not host:
        sys.stderr.write('git-ssh.py: host missing\n'); return 2

    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    try:
        client.connect(host, port=port, username=user, key_filename=KEY,
                       timeout=20, banner_timeout=20, auth_timeout=20,
                       look_for_keys=False, allow_agent=False)
    except Exception as e:
        sys.stderr.write('git-ssh.py: اتصال/احراز هویت ناموفق — %s: %s\n' % (type(e).__name__, e))
        return 255

    if command is None:
        client.get_transport().close()
        return 0

    chan = client.get_transport().open_session()
    chan.settimeout(None)
    chan.exec_command(command)

    def feed():
        try:
            while True:
                data = sys.stdin.buffer.read(65536)
                if not data:
                    break
                chan.sendall(data)
        except Exception:
            pass
        finally:
            try: chan.shutdown_write()
            except Exception: pass
    threading.Thread(target=feed, daemon=True).start()

    def drain_err():
        try:
            while True:
                data = chan.recv_stderr(65536)
                if not data: break
                sys.stderr.buffer.write(data); sys.stderr.buffer.flush()
        except Exception:
            pass
    threading.Thread(target=drain_err, daemon=True).start()

    while True:
        data = chan.recv(65536)
        if not data:
            break
        sys.stdout.buffer.write(data)
        sys.stdout.buffer.flush()
    rc = chan.recv_exit_status()
    client.close()
    return rc

if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
