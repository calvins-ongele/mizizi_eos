// engine/core/db/BaseModel.ts
import { db } from "@/engine/lib/db/mysql.client";
import { headers } from "next/headers";

export abstract class BaseModel<T> {
  protected abstract table: string;

  async find(id: number, pk = "id") {
    const r = await db.query<T[]>(
      `SELECT * FROM ${this.table} WHERE ${pk} = ? LIMIT 1`,
      [id]
    );
    return r[0] ?? null;
  }

  all() {
    return db.query<T[]>(`SELECT * FROM ${this.table}`);
  }

  where(col: string, op: string, value: any) {
    return db.query<T[]>(`SELECT * FROM ${this.table} WHERE ${col} ${op} ?`, [
      value,
    ]);
  }

  async firstWhere(col: string, value: []) {
    const where = col.split(",");
    for (let i = 0; i < where.length; i++) {
      where[i] = `${where[i]} = ? AND `;
    }
    // Remove the trailing " AND "
    where[where.length - 1] = where[where.length - 1].slice(0, -5);
    const r = await db.query<T[]>(
      `SELECT * FROM ${this.table} WHERE ${where.join(" ")} LIMIT 1`,
      value
    ); 
    console.log(`SELECT * FROM ${this.table} WHERE ${where.join(" ")} LIMIT 1`,
      value)
    return r[0] ?? null;
  }

  // alias — reads nicer in domain logic
  async findBy(col: string, value: any) {
    return await this.firstWhere(col, value);
  }

  async exists(col: string, value:any ) {
    const where = col.split(",");
    for (let i = 0; i < where.length; i++) {
      where[i] = `${where[i]} = ? AND `;
    }

    // Remove the trailing " AND "
    where[where.length - 1] = where[where.length - 1].slice(0, -5);
    const r = await db.query<any[]>(
      `SELECT 1 FROM ${this.table} WHERE ${where.join(" ")} LIMIT 1`,
      value
    );
    return Boolean(r.length);
  }

  async count() {
    const r = await db.query<{ count: number }[]>(
      `SELECT COUNT(*) AS count FROM ${this.table}`
    );
    return r[0].count;
  }

  create(values: Record<string, any>) {
    return db.insert(this.table, values);
  }

  update(values: Record<string, any>, where: string, params: any[], overrideTable = '') {
    let table = this.table;
    if (overrideTable.length > 0) table = overrideTable;
    return db.update(table, values, where, params);
  }

  delete(where: string, params: any[], overrideTable = '') {
    let table = this.table;
    if (overrideTable.length > 0) table = overrideTable;
    return db.delete(table, where, params);
  }
  async logAction(user_id: number|string,action: string, details: string,company_id?: string) {
    const headersList = await headers();
    const forwardedFor = headersList.get("x-forwarded-for");
    const ip = forwardedFor ? forwardedFor.split(",")[0].trim() : headersList.get("x-real-ip") || 'Unknown';
    const agent = headersList.get("user-agent") ?? 'Unknown';

    db.insert("activity_logs", {
      user_id,
      action,
      details,
      user_ip:ip,
      user_agent:agent,
      company_id 
    });
  }

  async saveCustomer(company_id:string, name:string, phone:string, email:string, address = '' ) {
    const [exists] = await db.query('select * from customers where company_id = ? and (email = ? OR phone = ?)', [company_id, email, phone]);
    if (exists) return exists.id;

    const user = await db.insert('customers', {
      name,email, phone, address,company_id
    });

    return user.id;
  }



}
