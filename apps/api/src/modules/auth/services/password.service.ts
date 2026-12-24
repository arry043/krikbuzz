import { Injectable } from "@nestjs/common";
import { hashPassword, needsPasswordRehash, verifyPassword } from "@krikbuzz/database";

@Injectable()
export class PasswordService {
  async hash(plainPassword: string): Promise<string> {
    return hashPassword(plainPassword);
  }

  async verify(storedHash: string, plainPassword: string): Promise<boolean> {
    return verifyPassword(storedHash, plainPassword);
  }

  needsRehash(storedHash: string): boolean {
    return needsPasswordRehash(storedHash);
  }
}
