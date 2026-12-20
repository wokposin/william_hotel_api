import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config()

/**
 *  Service for interacting with Redis cache.
 */
class Cache {
  private client: Redis;

  constructor() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || '127.0.01',
      port: Number(process.env.REDIS_PORT) || 6379,
      password: process.env.REDIS_PASSWORD || undefined
    });

    this.client.on('error', (err) => {
      console.error('Redis error:', err);
    });
  }
  
  /**
   * Set a value in Redis with optional TTL.
   * @param key - The Redis key to set.
   * @param value - The string value to store.
   * @param ttlsecond - Optional time ro live in seconds.
   */
  async set(key: string, value: string, ttlsecond?: number): Promise<void> {
    if (ttlsecond) {
      await this.client.set(key, value, 'EX', ttlsecond);
    } else {
      await this.client.set(key, value);
    }
  }

  /**
   * Get a value from Redis by key.
   * @param key - The redis key to retrieve it value.
   * @return The string value or null if not found.
   */
  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  /**
   * Checks and sets resend cooldown for a given key.
   * @param key - Unique key to track cooldown (e.g., email).
   * @param ttlsecond - The time in second for cool down to expires.
   * @return The dictionary of cooldown staus and ttl of cool down.
   */
  async checkCoolDown(
    key: string, ttlsecond: number
  ): Promise<{ allowed: boolean, secondLeft?: number }> {
    const redisKey: string = `cooldown:${key.toLowerCase()}`;
    const ttl: number = await this.client.ttl(redisKey);

    if (ttl > 0) {
      return { allowed: true, secondLeft: ttl }
    } else {
      await this.client.set(redisKey, '1', 'EX', ttlsecond);
      return { allowed: true };
    }
  }

  /**
   * Delete a key with it value from Redis.
   * @param key - The key to remove.
   */
  async delete(key: string): Promise<void> {
    await this.client.del(key);
  }
}

export default new Cache();
