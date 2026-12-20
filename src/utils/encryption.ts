import crypto from "crypto";
import dotenv from "dotenv";
//import { Customer } from "../models/Customer";
import { User, Customer } from "@prisma/client";

// Load environment variables
dotenv.config();

const algorithm = "aes-256-cbc";
// derive a 32-byte key from the secret
const key = crypto.scryptSync(process.env.ENCRYPTION_SECRET as string, "salt", 32);
const ivLength = 16;

/**
 * Encrypt a UTF-8 string using AES-256-CBC
 * @param text - plain text to encrypt
 * @returns encrypted string with IV prepended (iv:encrypted)
 */
export function encrypt(text: string): string {
  const iv = crypto.randomBytes(ivLength);
  const cipher = crypto.createCipheriv(algorithm, key, iv);
  let encrypted = cipher.update(text, "utf8", "hex");
  encrypted += cipher.final("hex");
  return iv.toString("hex") + ":" + encrypted;
}

/**
 * Decrypt an encrypted string back to plain text
 * @param encryptedText - encrypted string with IV prepended (iv:encrypted)
 * @returns decrypted plain text
 */
export function decrypt(encryptedText: string): string {
  const [ivHex, encrypted] = encryptedText.split(":");
  const iv = Buffer.from(ivHex, "hex");
  const decipher = crypto.createDecipheriv(algorithm, key, iv);
  let decrypted = decipher.update(encrypted, "hex", "utf8");
  decrypted += decipher.final("utf8");
  return decrypted;
}


export function getEncryptedFields<T extends "user" | "customer">(
  objType: T
): T extends "user" ? (keyof User)[] : (keyof Customer)[] {
  const customer: (keyof Customer)[] = [
    "phone",
    "address",
    "email",
    "idNumber",
    "occupation",
    "nationality",
    "vechicleNo",
    "state",
    "nationality",
  ];

  const user: (keyof User)[] = [
    "dob", "bank", "accountNo", "state", "nationality", "address",
    "phone", "nokName", "nokPhone", "nokAddress", "nokEmail", "nokRelation"
  ];

  const encryptedFields = { customer, user };
  return encryptedFields[objType] as any;
}


/**
 * Decrypts the specified fields of an object and returns a copy.
 */
export function decryptObject<T extends Record<string, any>>(
  obj: T,
  fields: (keyof T)[]
): T {
  const decrypted: T = { ...obj };

  for (const field of fields) {
    const value = decrypted[field];
    if (typeof value === "string" && value.trim() !== "") {
      try {
        (decrypted as Record<string, any>)[field as string] = decrypt(value);
      } catch (err) {
        console.warn(`Failed to decrypt field "${String(field)}":`, err);
      }
    }
  }

  return decrypted;
}

