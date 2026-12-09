import { BaseModel } from "@/engine/lib/db/BaseModel";
import { db } from "@/engine/lib/db/mysql.client";
import { Products } from "./products.types"; 
import { uuid } from "../../utils/crypto";
import { receiptNotePdfHtml } from "@/engine/lib/other-templates/receiptnote"; 
import { addDays, addHours, formatDateShort, nowUtc, receiptDate } from "@/engine/utils/dates";
import { ReceiptPrinter } from "@/engine/lib/receipt-printer";
import puppeteer from "puppeteer";
import { ok, pdf , fail, created } from "@/engine/core/http/responses";

class ProductsRepository extends BaseModel<Products> {
  protected table = "product_definitions";

  async searchx(search: string, companyId?: string, minSign = ">") {
    return await db.query<Products[]>(
      `SELECT
            pd.barcode, pd.id as product_definition_id, 
            CONCAT(pd.name, IF(pd.size IS NOT NULL, CONCAT(' ', pd.size), '')) AS product_name,
            pd.selling_price AS price_per_unit, pd.cost_price as cost_price,
            COALESCE(SUM(sm.quantity), 0) AS quantity_available
        FROM product_definitions pd
        LEFT JOIN stock_movements sm
            ON sm.product_definition_id = pd.id
        WHERE
            sm.quantity ${minSign}  0 AND
            pd.is_active = TRUE and pd.product_company_id = '${companyId}'
            AND (
                pd.barcode = '${search}'
                OR pd.name LIKE CONCAT('%${search}%')
            )
        GROUP BY
            pd.id,
            pd.barcode,
            pd.name,
            pd.size,
            pd.selling_price
        ORDER BY
            pd.name ASC`,
      []
    );
  }
  
  async search(search: string, companyId?: string, purpose?:string, saleId?:string, minSign = ">") {
    const searchPattern = `%${search}%`; 

    let mainFrom = "FROM product_definitions pd"; 
    let additionalWhereCondition = '';
    const queryValues = [companyId, search, searchPattern];
    let quantityAvailable = " COALESCE(SUM(sm.quantity), 0) AS quantity_available ";

    if (purpose === 'return') { // fetch max qty available for return
      additionalWhereCondition = ` AND s.receipt_no = ? `;
      queryValues.push(saleId);
      quantityAvailable = `si.quantity as quantity_available`;
      minSign = ">="; 
       mainFrom = `FROM sale_items si 
       JOIN sales s ON si.sale_id = s.id
                   JOIN product_definitions pd ON si.product_definition_id = pd.id`;
    }

    return await db.query<Products[]>(
      `SELECT
          pd.barcode,  
          pd.id AS product_definition_id, 
          CONCAT(pd.name, IF(pd.size IS NOT NULL, CONCAT(' ', pd.size), '')) AS product_name,
          pd.selling_price AS price_per_unit, 
          pd.cost_price AS cost_price,
          ${quantityAvailable}
          
      ${mainFrom}
      LEFT JOIN stock_movements sm
          ON sm.product_definition_id = pd.id
      WHERE
          
          pd.is_active = TRUE 
          AND pd.product_company_id = ?
          AND (
              pd.barcode = ?
              OR pd.name LIKE ?
          )
          ${additionalWhereCondition}
      GROUP BY
          pd.id,
          pd.barcode,
          pd.name,
          pd.size,
          pd.selling_price,
          pd.cost_price
      HAVING quantity_available ${minSign}  0
      ORDER BY
          pd.name ASC`,
      queryValues
    );
  }

  async stockCount(companyId?: string, page = 1, limit = 20, orderDir = "DESC") { 
    const offset = (page - 1) * limit;

    const items = await db.query<Products[]>(
      `SELECT
          pd.barcode, pc.name as category_name,
          CONCAT(pd.name, IF(pd.size IS NOT NULL, CONCAT(' ', pd.size), '')) AS product_name,
          COALESCE(SUM(sm.quantity), 0) AS stock_count
      FROM product_definitions pd
      LEFT JOIN stock_movements sm
          ON sm.product_definition_id = pd.id
      LEFT JOIN product_categories pc ON  pc.id = pd.category_id
      WHERE
          pd.is_active = TRUE 
          AND pd.product_company_id = ?
          
      GROUP BY
          pd.id,
          pd.barcode,
          pd.name,
          pd.size
      ORDER BY
          stock_count ${orderDir}
      LIMIT ? OFFSET ?
      `,
      [companyId, limit, offset]
    );

    
  const [countRow] = await db.query(
    `SELECT COUNT(*) as total FROM return_items where company_id = '${companyId}'`
  );

    const output  = {
      data: items,
      total: countRow.total,
      page,
      limit,
      totalPages: Math.ceil(countRow.total / limit),
    };
  
    return output;
  }

  async addCategory(data: { name: string; company_id?: string }) {
    const categ = await db.query(
      `select * from product_categories where name = ? and company_id = ?
      `,
      [data.name, data.company_id]
    );
    if (categ.length > 0) {
      return fail(new Error("Units already exists."));
      //throw new Error("Category already exists");
    }

    const result = await db.query(
      `INSERT INTO product_categories (name, company_id) VALUES (?, ?)`,
      [data.name, data.company_id]
    );
    const insertId = (result as any).insertId;
    return this.find(insertId);
  }
  
  async addReturnReason(data: { name: string; company_id?: string }) {
    const categ = await db.query(
      `select * from return_reasons where name = ? and company_id = ?
      `,
      [data.name, data.company_id]
    );
    if (categ.length > 0) {
      return fail(new Error("Return reason already exists.")); 
    }

    const result = await db.query(
      `INSERT INTO return_reasons (name, company_id) VALUES (?, ?)`,
      [data.name, data.company_id]
    );
    const insertId = (result as any).insertId;
    return this.find(insertId);
  }
  async addUnit(data: { name: string; company_id?: string }) {
    const categ = await db.query(
      `select * from units where name = ? and units_company_id = ?
      `,
      [data.name, data.company_id]
    );
    if (categ.length > 0) {
      return fail(new Error("Category already exists.")); 
    }

    const result = await db.query(
      `INSERT INTO units (name, units_company_id) VALUES (?, ?)`,
      [data.name, data.company_id]
    );
    const insertId = (result as any).insertId;
    return this.find(insertId);
  }

  async getCategories(company_id?: string) {
    return db.query(
      `SELECT * FROM product_categories where company_id = '${company_id}' ORDER BY name ASC`
    );
  }
  async updateCategory(id: number, data: { name: string }) {
    const categ = await db.query(
      `select * from product_categories where name = ? AND id != ?`,
      [data.name, id]
    ); 
    if (categ.length > 0) {
      return fail(new Error("Category already exists."));
      //throw new Error("Category already exists");
    }
    await db.query(`UPDATE product_categories SET name = ? WHERE id = ?`, [
      data.name,
      id,
    ]);
    return this.find(id);
  }
  
  async updateReturnReason(id: number, data: { name: string }) {
    const categ = await db.query(
      `select * from return_reasons where name = ? AND id != ?`,
      [data.name, id]
    );
    if (categ.length > 0) {
      return fail(new Error("Return reason already exists."));
      //throw new Error("Category already exists");
    }
    await db.query(`UPDATE return_reasons SET name = ? WHERE id = ?`, [
      data.name,
      id,
    ]);
    return this.find(id);
  }
  async updateUnit(id: number, data: { name: string }) {
    const categ = await db.query(
      `select * from units where name = ? AND id != ?`,
      [data.name, id]
    );
    if (categ.length > 0) {
      return fail(new Error("Unit already exists."));
      //throw new Error("Category already exists");
    }
    await db.query(`UPDATE units SET name = ? WHERE id = ?`, [
      data.name,
      id,
    ]);
    return this.find(id);
  }
  
  async updateSupplier(id: number, data: { name: string, email:string, phone:string, company_id?: string }) {
    const categ = await db.query(
      `select * from suppliers where name = ? AND id != ?`,
      [data.name, id]
    );
    if (categ.length > 0) {
      return fail(new Error("Supplier already exists."));
      //throw new Error("Category already exists");
    }
    await db.query(`UPDATE suppliers SET name = ?, email = ?, phone = ? WHERE id = ?`, [
      data.name,
      data.email,
      data.phone,
      id,
    ]);
    return this.find(id);
  }

  async deleteCategory(id: number) {
    return await db.query(`DELETE FROM product_categories WHERE id = ?`, [id]);
  }
  async  deleteProduct(id:number) {
    return await db.query(`DELETE FROM product_definitions WHERE id = ?`, [id]);
  }
  async getDefinitionsData(id:number) {
    const [data] = await db.query(`SELECT *   
      FROM product_definitions  
      WHERE product_definitions.id = ?`, [id]);
    return data;
  }
  async deleteUnit(id: number) {
    return await db.query(`DELETE FROM units WHERE id = ?`, [id]);
  }

  async deleteReturnReason(id: number) {
    return await db.query(`DELETE FROM return_reasons WHERE id = ?`, [id]);
  }
  async getReturnReasons(company_id?: string) {
    return db.query(
      `SELECT * FROM return_reasons where company_id = '${company_id}' ORDER BY name ASC`
    );
  }
  async getUnits(company_id?: string) {
    return db.query(
      `SELECT * FROM units where units_company_id = '${company_id}' ORDER BY name ASC`
    );
  }

  async addDefinition(data: { company_id?: string; user_id:number, form: any }) {
    const formdata = data.form;

    //check if we are updating
    const productid = formdata.productid; 
    if (productid.length > 0) {
      //update 
      const rez = await db.update("product_definitions", {
        name:formdata.name, size:formdata.size, barcode:formdata.barcode,
        category_id:formdata.category_id, unit_id:formdata.unit_id, cost_price:formdata.cost_price,
        selling_price:formdata.selling_price,is_serialized:formdata.is_serialized
      }, "id=?", [productid]);
 
      return productid;
    }
    const categ = await db.query(
      `select * from product_definitions where barcode = ? and product_company_id = ?
      `,
      [data.form.barcode, data.company_id]
    );

    if (categ.length > 0) {
      return fail(new Error("Product already exists."));
    }

     
    const result = await db.query(
      `INSERT INTO product_definitions (uuid,name,size,barcode,category_id,unit_id,cost_price,
      selling_price,is_serialized,product_company_id  ) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [uuid(), formdata.name, formdata.size, formdata.barcode, formdata.category_id, formdata.unit_id, formdata.cost_price,
        formdata.selling_price, formdata.is_serialized, data.company_id]
    );

    const insertId = (result as any).insertId;
    await db.insert("stock_movements", {
      uuid: uuid(),
      product_definition_id: insertId,
      quantity: 0,
      type: "purchase",
      reference_type: "purchase",
      user_id: data.user_id
    });
    // serialized products must have unique barcodes, so we return the existing product if barcode already exists
    //product_items
    return this.find(insertId);
  }

  async getDefinitionsx(company_id?: string) {
    return db.query(
      `SELECT * FROM product_definitions where product_company_id = '${company_id}' ORDER BY name ASC`
    );
  }

async fetchReturnItems(company_id?:string, page = 1, limit = 20){
  const offset = (page - 1) * limit;
  const items = await db.query(
    `SELECT return_items.*, users.name as user_name, product_definitions.name as product_name, return_reasons.name as reason
     FROM return_items 
     LEFT JOIN users ON users.id = return_items.returned_by  
     LEFT JOIN product_definitions ON product_definitions.id = return_items.product_definition_id
     LEFT JOIN return_reasons ON return_reasons.id = return_items.reason_id
     where  return_items.company_id = '${company_id}'
     ORDER BY return_items.id desc 
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );

  
  const [countRow] = await db.query(
    `SELECT COUNT(*) as total FROM return_items where company_id = '${company_id}'`
  );

    const output  = {
    data: items,
    total: countRow.total,
    page,
    limit,
    totalPages: Math.ceil(countRow.total / limit),
  };
 
  return output;
  
}
async getDefinitions(company_id?:string, page = 1, limit = 20, q = "") {
  const offset = (page - 1) * limit;

  let rows;
  if (q && q.length > 0) { 
    
  rows = await db.query(
    `SELECT * 
     FROM product_definitions 
     where  product_company_id = '${company_id}' AND (name LIKE ? OR barcode LIKE ?)
     ORDER BY name ASC 
     LIMIT ? OFFSET ?`,
    [ `%${q}%`, `%${q}%`, limit, offset ]
  );
  } else {
  rows = await db.query(
    `SELECT * 
     FROM product_definitions 
     where  product_company_id = '${company_id}'
     ORDER BY name ASC 
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );
  }

  const [countRow] = await db.query(
    `SELECT COUNT(*) as total FROM product_definitions where product_company_id = '${company_id}'`
  );

  const output  = {
    data: rows,
    total: countRow.total,
    page,
    limit,
    totalPages: Math.ceil(countRow.total / limit),
  };
 

  return output;
}

async getSuppliers(company_id?: string) {
  const rows = await db.query(
    `SELECT * 
     FROM suppliers 
     where  company_id = ? ORDER BY id desc `,
    [company_id ]
  );

  return rows;
}

async addSupplier(data: { name: string, email:string, phone:string, company_id?: string }) {
  const supplier = await db.insert("suppliers", {name: data.name, email:data.email, phone:data.phone, company_id: data.company_id});
  return this.find(supplier.insertId);
}

async addSupply(data: { cart:any[], total_cost: number, total_qty:number, userid:number, companyid?: string }) {  
  // 1. stock_movements
  // 2.purchases
  // 3. purchase_items
  /**
   * @TODO -- use transaction query 
   * */

  const purchase = await db.insert("purchases", {
    uuid: uuid(),
    supplier_name: data.cart[0].supplier_id,
    total_cost: data.total_cost,
    user_id: data.userid, 
    quantity: data.total_qty, 
    company_id: data.companyid
  });

  for(const item of data.cart) {
    await db.insert("purchase_items", { 
      purchase_id: purchase.id,
      product_definition_id: item.product_definition_id,
      quantity: item.qty,
      cost_price: item.price,
    });

    await db.insert("stock_movements", {
      uuid: uuid(),
      product_definition_id: item.product_definition_id,
      quantity: item.qty,
      type: "purchase",
      reference_type: "purchase",
      user_id: data.userid
    });
  }

  return purchase.id; 
}
async getPurchases(company_id?: string, page = 1, limit = 20) {
  const offset = (page - 1) * limit; 

  const rows = await db.query(
    `SELECT p.id as purchase_id, total_cost, quantity, p.created_at as created_at, s.name as supplier_name
     FROM purchases p
     JOIN suppliers s ON supplier_name = s.id AND s.company_id = p.company_id
     where  p.company_id = '${company_id}'
     ORDER BY p.id desc 
     LIMIT ? OFFSET ?`,
    [limit, offset]
  );

  const [countRow] = await db.query(
    `SELECT COUNT(*) as total FROM purchases where company_id = '${company_id}'`
  );

  const output  = {
    data: rows,
    total: countRow.total,
    page,
    limit,
    totalPages: Math.ceil(countRow.total / limit),
  };
 

  return output;

}

async returnItems(data: {  
      product_definition_id: number, quantity: number, reason_id: number, 
      description: string, user_id: number, saleId:string, company_id?: string 
      customerName?:string,customerPhone?:string,customerEmail?:string, method?:string
    }) {
         
        
  const now = new Date();
  //must have been sold within a few hours:
  const [product] = await db.query(`
    SELECT items.* 
    FROM sale_items items
    JOIN product_definitions pd ON items.product_definition_id = pd.id
    LEFT JOIN sales s ON sale_id = s.id
    WHERE pd.id = ? AND s.created_at > ? AND s.status = ?
    `, [data.product_definition_id, addHours(now, -Number(process.env.RETURN_HRS_ALLOWED) ), 'paid']); //paid just meant completed in this case
 
    if (!product) {
      return fail(new Error(`Could not find the product's sales record in the last ${process.env.RETURN_HRS_ALLOWED} hours.`));
    }
    if (product.quantity < data.quantity) { 
      return fail(new Error(`You're attempting to return more than ${product.quantity} item(s) possible.`));
    }
   
 

  const purchase = await db.insert("return_items", {
    uuid: uuid(),
    product_definition_id: data.product_definition_id,
    sales_receipt_id:data.saleId,
    quantity: data.quantity,
    reason_id: data.reason_id,
    description: data.description,
    returned_by: data.user_id,
    company_id: data.company_id
  });

  
  await db.insert("stock_movements", { 
      uuid:uuid(),
      product_definition_id:data.product_definition_id,
      quantity:Number(`-${data.quantity || 0}`),
      type:'return',
      reference_type:"Return",
      reference_id:15,
      user_id:data.user_id||1,
  } ); 

  //status of the sale
  //1. reduce sale_items.qty
  const newQty = Number(product.quantity) - data.quantity; 
  //2. update this row's qty
  await db.update('sale_items', {quantity: newQty }, 'id = ?', [product.id]);
  //3. if newQty === 0, look for other sold items within this sales
  // if zero too, cancel the whole sale
  if (newQty <= 0) {
    const otherSales = await db.query(`SELECT items.* 
      FROM sale_items items
      LEFT JOIN sales s ON items.sale_id = s.id
      WHERE items.quantity > 0 AND items.sale_id = ?
      `, [product.sale_id]);

      if (otherSales.length === 0) {
        // Only if all sold items in the list are returned. 
        await db.update('sales', { status: 'cancelled' }, "id = ? ", [product.sale_id]);
      }
  }

  
  const amount = data.quantity * Number(product.selling_price);
  const [company] = await db.query('SELECT * FROM organizations WHERE uuid = ?', [data.company_id]);
  let status = 'pending';
  let msg = "A refund has been requested awaiting approval.";
  if (company.cash_refunds === 1) {
    status = 'approved';
    msg = "Cash refunds are automatically approved. You are free to proceed.";
  }

  const customerId = await this.saveCustomer(data.company_id??'', data.customerName??'', data.customerPhone??"", data.customerEmail??"");

  await db.insert('refund_queue', {
    sale_receipt_no:data.saleId,
    sale_item_id:product.id,
    return_id:purchase.id,
    requested_by:data.user_id,
    amount,
    status,
    company_id:data.company_id,
    customer_id:customerId,
    refund_method:data.method
  });

  return created(msg);


}

async getPurchaseReceipt(purchaseId:number) { 
  const items = await db.query(`SELECT items.*, total_cost, p.quantity total_items_purchased,
    s.name as supplier_name, s.email as supplier_email, s.phone as supplier_phone ,
    u.name as user_name, u.email as user_email, u.phone as user_phone, u.user_company_id as user_company_id,
    pd.name as product_name, pd.size as product_size, pd.barcode as product_barcode
    FROM purchase_items  items
    LEFT JOIN product_definitions pd ON pd.id = items.product_definition_id
    LEFT JOIN purchases p ON items.purchase_id = p.id
    LEFT JOIN suppliers s ON s.id = p.supplier_name
    LEFT JOIN users u ON u.id = p.user_id
    
    WHERE items.purchase_id = ? `,[purchaseId] );
    
    const p = await this.printerList(items); 
    return p;



    /**
     * [
        {
    id: 43,
    purchase_id: 1,
    product_definition_id: 1,
    quantity: 50,
    cost_price: '62.00',
    created_at: 2026-11-30T10:19:54.000Z,
    total_cost: '3100.00',
    total_items_purchased: 50,
    supplier_name: 'AllPoint',
    supplier_email: 'allpointstorelimited@gmail.com',
    supplier_phone: '0729282033',
    user_name: 'John doe',
    user_email: 'dashb@gmail.com',
    user_phone: '0123456777',
    user_company_id: '2e682df5-2de9-445e-937d-34f8db3260fb',
    product_name: 'Fanta Blackcurrent',
    product_size: '500ml',
    product_barcode: 'BC-BLC-50'
  }
      ]
     */
 

}

async printerList(dataToPrint:any[]) {
   let [company] = await db.query("SELECT * FROM organizations WHERE uuid = ?", [dataToPrint[0].user_company_id ?? '']);
    if (!company) {
      company = {
          institution_name: "Mizizi Classifieds"
      }
    }
    let receiptNoteBody = ""; 
    let grandTotal = 0;
    for (let i = 0; i < dataToPrint.length; i++) {
      const row = dataToPrint[i];
     const j = i + 1; 
     const rowVal = Number(row.cost_price || 0) * Number(row.quantity || 0);
     grandTotal += rowVal;
     
      receiptNoteBody +=` 
          <div class="row mb-2 mb-sm-0 py-25 bgc-default-l4">
              <div class="d-none d-sm-block col-md-1">${j}</div>
              <div class="col-md-3">${row.product_name}</div>
              <div class="d-none d-sm-block col-md-2">${row.quantity}  </div>
              <div class="d-none d-sm-block col-md-2">${row.product_size} </div>
              <div class="d-none d-sm-block col-md-2 text-95">KES ${row.cost_price} </div>
              <div class="col-md-2 text-secondary-d2">KES ${rowVal.toFixed(2)}</div>
          </div>
      `;
       `
        <tr>
        <td>${j}</td>
        <td>${row.product_name} </td>
        <td>${row.quantity} </td>
        <td>${row.product_size} </td>
        <td>KES ${row.cost_price} </td>
        <td>KES ${rowVal.toFixed(2)} </td>
        </tr>
      `;
    }
  
    const tax = (grandTotal) * 16 / 116; // 0.16 * (data.cartValue||0);
    let html = receiptNotePdfHtml().replaceAll("{{body}}", receiptNoteBody).replaceAll("{{invoice_no}}", dataToPrint[0]?.purchase_id??'' )
    .replaceAll("{{supplier_name}}", dataToPrint[0].supplier_name||'Suppler')
    .replace("{{supplier_address}}",  dataToPrint[0].supplier_email||'Suppler Address')
    .replace("{{supplier_phone}}", dataToPrint[0].supplier_phone||'')
    .replace("{{due_date}}", formatDateShort(  dataToPrint[0].created_at ?? nowUtc()))
    .replace("{{payment_status}}", "Paid")
    .replace("{{comentary_notes}}", ``)
    .replace("{{subtotal}}", String(grandTotal) )
    .replace("{{grandtotal}}",  String(grandTotal) )
    .replace("{{company_name}}", company.institution_name||"")
    .replace("{{tax}}", tax.toFixed(2) )
    .replace("{{served_by}}", `${dataToPrint[0].user_name||''}` )
    .replace("{{pieces_received}}", dataToPrint[0].total_items_purchased??0 ); 
    

    
    const sendToPrinter = {
      company_name:company.institution_name||"",
      company_address: company.address||"",
      company_pin: company.pin||"",
      company_tel:company.phone||"",
      receipt_no:'',//data.receipt_no,
      date: receiptDate(),
      customer_name: '',// data.customer_name || 'Walk-in',
      customer_phone: '', // data.customer_phone,
      subtotal:(grandTotal) - 0,
      tax: tax || 0,
      total: grandTotal,
      served_by: `${dataToPrint[0].user_name||''}`,
      amount_received: 0, //Number(data.cash_amount || 0),
      payment_method: '', //data.mode_of_payment,
      dataToPrint,

      
    };
    try {
      const receiptPrinter = new ReceiptPrinter();  
      const printerResult = await receiptPrinter.print(sendToPrinter);
      return ok(printerResult);
    } catch(e) {
      try {
        const browser = await puppeteer.launch();
        const page = await browser.newPage(); 
        await page.setContent(html); 
        const pdfBuffer = await page.pdf({
          format: 'A4',
          printBackground: true
        }); 
        await browser.close(); 
        return pdf(pdfBuffer, "ReceiptNote");
      } catch(error) {
        return fail(error);
      } 
      return fail(e);
    }


}
async refundTicket(form:any, companyId:string, userId:string|number) {
  const purchase = await db.insert("refund_tickets", {
    uuid: uuid(),
    company_id: companyId,
    user_id: userId,
    form_data: JSON.stringify(form)
  });
  return purchase.id;
}



}

export const productsRepository = new ProductsRepository();
