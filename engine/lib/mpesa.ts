import { timeStamp } from "console";
import { formatYmdHis } from "../utils/dates";
import { serverName } from "../utils/helpers";

class Mpesa { 
    private PAYBILL_NUMBER:string;
    private C2B_PASSKEY:string;
    private authHeaders:string;
    private PAYBILL_TYPE:string = 'CustomerPayBillOnline';//CustomerBuyGoodsOnline
    private INITIATOR:string;
    private SECURITYCREDENTIAL:string;

    constructor(CONSUMER_KEY:string, CONSUMER_SECRET:string, PAYBILL_NUMBER:string, C2B_PASSKEY:string, PAYBILL_TYPE:string, INITIATOR:string='', SECURITYCREDENTIAL:string='') {
         
        this.PAYBILL_NUMBER = PAYBILL_NUMBER;
        this.C2B_PASSKEY = C2B_PASSKEY;
        this.PAYBILL_TYPE = PAYBILL_TYPE
        this.authHeaders = Buffer.from(`${PAYBILL_NUMBER}${CONSUMER_KEY}${CONSUMER_SECRET}`, 'utf8').toString('base64');
        this.INITIATOR = INITIATOR;
        this.SECURITYCREDENTIAL = SECURITYCREDENTIAL;
    }

    async getAccessToken() {
        const url = 'https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials'; 
        const response = await fetch(url, {method:"POST",  
            headers: {
                'Content-Type':'application/json',
                'Authorization':`Basic ${this.authHeaders}`
            }
        });

        if (!response.ok) throw new Error("Could not get access token");
        const result = await response.json();
        return result.access_token;
    }

    async promptUser(amount:number, phone:string, reference:string) {
        const url = 'https://api.safaricom.co.ke/mpesa/stkpush/v1/processrequest'; 
        const CallBackURL = `${serverName()}/api/webhooks/mpesa-hook/prompt/${reference}`;
        const TimeStamp = formatYmdHis();
        const password = Buffer.from(`${this.PAYBILL_NUMBER}${this.C2B_PASSKEY}${TimeStamp}`, 'utf8').toString('base64');
        const form = { 
            BusinessShortCode:this.PAYBILL_NUMBER,
            Password:password,
            Timestamp: TimeStamp,
            TransactionType: this.PAYBILL_TYPE,
            Amount:amount,
            PartyA:phone,
            PartyB: this.PAYBILL_NUMBER,
            PhoneNumber:phone,
            CallBackURL:CallBackURL,
            AccountReference:reference,
            TransactionDesc:reference
        };
        const response = await fetch(url, {method:"POST",  
            headers: {
                'Content-Type':'application/json',
                body: JSON.stringify(form),
                'Authorization':`Basic ${this.authHeaders}`
            }
        });

        const result = await response.json();
        const conversationId = result?.CheckoutRequestID ?? null;
        if (!conversationId) throw new Error("Couldn't process your request. Try again later");
        return conversationId;
    }

    async sendMoneytoUser(amount:string, phone:string, reference:string) {
        
        const url = 'https://api.safaricom.co.ke/mpesa/b2c/v1/paymentrequest'; 
        const CallBackURL = `${serverName()}/api/webhooks/mpesa-hook/b2c-callback/${reference}`;
        const TimeStamp = formatYmdHis();
        const password = Buffer.from(`${this.PAYBILL_NUMBER}${this.C2B_PASSKEY}${TimeStamp}`, 'utf8').toString('base64');
        const form = { 
            InitiatorName: this.INITIATOR,
            SecurityCredential: this.SECURITYCREDENTIAL,
            CommandID: 'BusinessPayment',
            Amount: amount,
            PartyA: this.PAYBILL_NUMBER,
            PartyB: phone,
            Remarks: 'Widthdrawals',
            QueueTimeOutURL: CallBackURL,
            ResultURL: CallBackURL,
            IdentifierType: 'Organization Short Code',
            Occassion: 'BusinessPayment'
        };
        const response = await fetch(url, {method:"POST",  
            headers: {
                'Content-Type':'application/json',
                body: JSON.stringify(form),
                'Authorization':`Basic ${this.authHeaders}`
            }
        });

        const result = await response.json();
        const conversationId = result?.CheckoutRequestID ?? null;
        if (!conversationId) throw new Error("Couldn't process your request. Try again later");
        return conversationId;
    }

    async tillBalance() {}
    async processRefund(){}



}