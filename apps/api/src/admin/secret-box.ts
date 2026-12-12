import {
  createCipheriv,
  createDecipheriv,
  hkdfSync,
  randomBytes,
} from "node:crypto";

const version = "v1";
const ivLength = 12;

/**
 * ADMIN_TOKEN에서 유도한 키로 인증 앱 비밀 값을 암호화한다. SQLite 파일이나 백업만으로는
 * 비밀 값을 얻을 수 없다. 토큰이 바뀌면 복호화할 수 없지만, 그때는 시작 시 초기화가
 * 자격 정보를 지운다.
 */
export type SecretBox = {
  seal(plain: Uint8Array): string;
  /** 형식이 틀리거나 키가 다르면 null. */
  open(sealed: string): Buffer | null;
};

export function createSecretBox(adminToken: string): SecretBox {
  const key = Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(adminToken, "utf8"),
      Buffer.from("ttscore-admin-totp", "utf8"),
      Buffer.from(version, "utf8"),
      32,
    ),
  );

  return {
    seal(plain) {
      const iv = randomBytes(ivLength);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const ciphertext = Buffer.concat([cipher.update(plain), cipher.final()]);
      return [
        version,
        iv.toString("base64url"),
        cipher.getAuthTag().toString("base64url"),
        ciphertext.toString("base64url"),
      ].join(".");
    },
    open(sealed) {
      const [tag, ivText, authText, bodyText, ...rest] = sealed.split(".");
      if (tag !== version || rest.length > 0) return null;
      try {
        const iv = Buffer.from(ivText ?? "", "base64url");
        const auth = Buffer.from(authText ?? "", "base64url");
        if (iv.length !== ivLength || auth.length !== 16) return null;
        const decipher = createDecipheriv("aes-256-gcm", key, iv);
        decipher.setAuthTag(auth);
        return Buffer.concat([
          decipher.update(Buffer.from(bodyText ?? "", "base64url")),
          decipher.final(),
        ]);
      } catch {
        return null;
      }
    },
  };
}
