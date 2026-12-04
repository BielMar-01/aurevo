import { createHash, randomBytes } from "node:crypto";

/** 256 bits aleatórios em texto seguro para endereço (43 caracteres). */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const newShareToken = () => randomBytes(32).toString("base64url");

/** O banco guarda só isto: quem lê a tabela não consegue montar o endereço. */
export const hashShareToken = (token: string) => createHash("sha256").update(token).digest("hex");
