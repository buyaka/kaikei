export type EbarimtPayload = {
  saleId: string;
  total: string;
  vat: string;
  items: { name: string; qty: string; price: string }[];
};

export type EbarimtResult = {
  status: 'sent' | 'stubbed' | 'failed';
  lottery?: string;
  qrData?: string;
  error?: string;
};

export interface EbarimtAdapter {
  send(payload: EbarimtPayload): Promise<EbarimtResult>;
}

export class StubEbarimtAdapter implements EbarimtAdapter {
  async send(payload: EbarimtPayload): Promise<EbarimtResult> {
    return {
      status: 'stubbed',
      lottery: `DEV-${payload.saleId.slice(-6).toUpperCase()}`,
      qrData: `ebarimt:stub:${payload.saleId}:${payload.total}`,
    };
  }
}
