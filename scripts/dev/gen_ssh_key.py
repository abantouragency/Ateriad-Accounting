#!/usr/bin/env python3
"""تولید کلید SSH اختصاصی این محیط برای گیت‌لب سازمان (بدون نیاز به ssh-keygen).

کلید خصوصی: ~/.ssh/id_ed25519_gitlab  (0600)
خروجی: خط کلید عمومی برای ثبت در گیت‌لب (Deploy Key با دسترسی نوشتن یا SSH Key شخصی)
"""
import os, stat
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ed25519

KEY = '/home/z/my-project/scripts/attic/ssh/id_ed25519_gitlab'
PUB = KEY + '.pub'
COMMENT = 'rezapilot@ateriad-sandbox'

os.makedirs(os.path.dirname(KEY), mode=0o700, exist_ok=True)
if not os.path.exists(KEY):
    sk = ed25519.Ed25519PrivateKey.generate()
    priv = sk.private_bytes(serialization.Encoding.PEM,
                           serialization.PrivateFormat.OpenSSH,
                           serialization.NoEncryption())
    with open(KEY, 'wb') as f:
        f.write(priv)
    os.chmod(KEY, stat.S_IRUSR | stat.S_IWUSR)
    pub = sk.public_key().public_bytes(serialization.Encoding.OpenSSH,
                                       serialization.PublicFormat.OpenSSH).decode()
    with open(PUB, 'w', encoding='utf-8') as f:
        f.write(pub + ' ' + COMMENT + '\n')
    print('کلید تولید شد:', KEY)
else:
    print('کلید موجود است:', KEY)
print('--- PUBLIC KEY ---')
print(open(PUB, encoding='utf-8').read().strip())
