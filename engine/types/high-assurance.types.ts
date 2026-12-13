import crypto from "crypto";

export type AssuranceLevel = "standard" | "otp" | "kyc_id" | "pki_certificate" | "kyc_and_pki";

export function requiresKyc(level?: string | null): boolean {
  return level === "kyc_id" || level === "kyc_and_pki";
}

export function requiresCertificate(level?: string | null): boolean {
  return level === "pki_certificate" || level === "kyc_and_pki";
}

export interface KycVerificationRequest {
  organizationUuid: string;
  contractUuid: string;
  sessionUuid: string;
  participant: {
    id: number;
    fullName: string;
    email: string;
    phone?: string | null;
  };
  documentType?: "national_id" | "passport" | "drivers_license";
  documentNumber?: string;
  returnUrl: string;
}

export interface KycVerificationResult {
  provider: string;
  externalReference: string;
  status: "verified" | "pending" | "failed" | "rejected";
  verifiedAtUtc?: string;
  metadata?: Record<string, unknown>;
}

export interface DigitalCertificateSignRequest {
  organizationUuid: string;
  contractUuid: string;
  sessionUuid: string;
  signerEmail: string;
  signerName: string;
  documentSha256: string;
  kycReference?: string | null;
}

export interface DigitalCertificateSignResult {
  provider: string;
  signatureId: string;
  certificateSubject: string;
  certificateIssuer: string;
  certificateSerial: string;
  signedAtUtc: string;
  signatureEnvelopeHash: string;
}

export interface KycProviderAdapter {
  readonly providerKey: string;
  initiateVerification(req: KycVerificationRequest): Promise<{
    externalReference: string;
    verificationUrl?: string;
    status: "pending" | "verified";
    verifiedAtUtc?: string;
    metadata?: Record<string, unknown>;
  }>;
  checkVerificationStatus(externalReference: string): Promise<KycVerificationResult>;
}

export interface CertificateSigningProviderAdapter {
  readonly providerKey: string;
  signDocumentDigest(req: DigitalCertificateSignRequest): Promise<DigitalCertificateSignResult>;
}

class UnconfiguredKycAdapter implements KycProviderAdapter {
  readonly providerKey = "unconfigured";
  async initiateVerification(): Promise<never> {
    throw new Error("No KYC ID verification provider is configured for this contract.");
  }
  async checkVerificationStatus(): Promise<never> {
    throw new Error("No KYC ID verification provider is configured for this contract.");
  }
}

class UnconfiguredCertificateAdapter implements CertificateSigningProviderAdapter {
  readonly providerKey = "unconfigured";
  async signDocumentDigest(): Promise<never> {
    throw new Error("No certificate-backed digital signing provider is configured for this contract.");
  }
}

/**
 * Built-in deterministic sandbox adapter for local/staging testing of Level 4 & Level 5 flows.
 */
class SandboxKycAdapter implements KycProviderAdapter {
  readonly providerKey = "sandbox";
  async initiateVerification(req: KycVerificationRequest) {
    const ref = `KYC-SBX-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const nowUtc = new Date().toISOString().slice(0, 19).replace("T", " ");
    return {
      externalReference: ref,
      status: "verified" as const,
      verifiedAtUtc: nowUtc,
      metadata: {
        mode: "sandbox",
        documentType: req.documentType || "national_id",
        maskedId: req.documentNumber ? `***${req.documentNumber.slice(-4)}` : null,
      },
    };
  }
  async checkVerificationStatus(externalReference: string): Promise<KycVerificationResult> {
    return {
      provider: this.providerKey,
      externalReference,
      status: "verified",
      verifiedAtUtc: new Date().toISOString().slice(0, 19).replace("T", " "),
    };
  }
}

class SandboxCertificateAdapter implements CertificateSigningProviderAdapter {
  readonly providerKey = "sandbox";
  async signDocumentDigest(req: DigitalCertificateSignRequest): Promise<DigitalCertificateSignResult> {
    const signedAtUtc = new Date().toISOString().slice(0, 19).replace("T", " ");
    const envelopeHash = crypto
      .createHash("sha256")
      .update(`${req.documentSha256}:${req.signerEmail}:${signedAtUtc}`)
      .digest("hex");

    return {
      provider: this.providerKey,
      signatureId: `PKI-SBX-${crypto.randomBytes(6).toString("hex").toUpperCase()}`,
      certificateSubject: `CN=${req.signerName}, EMAILADDRESS=${req.signerEmail}`,
      certificateIssuer: "CN=Mizizi High-Assurance Sandbox Root CA",
      certificateSerial: crypto.randomBytes(8).toString("hex").toUpperCase(),
      signedAtUtc,
      signatureEnvelopeHash: envelopeHash,
    };
  }
}

class HighAssuranceRegistry {
  private kycProviders = new Map<string, KycProviderAdapter>();
  private certProviders = new Map<string, CertificateSigningProviderAdapter>();

  constructor() {
    this.registerKycProvider(new UnconfiguredKycAdapter());
    this.registerCertificateProvider(new UnconfiguredCertificateAdapter());

    if (process.env.NODE_ENV !== "production" || process.env.ENABLE_ASSURANCE_SANDBOX === "true") {
      this.registerKycProvider(new SandboxKycAdapter());
      this.registerCertificateProvider(new SandboxCertificateAdapter());
    }
  }

  registerKycProvider(adapter: KycProviderAdapter) {
    this.kycProviders.set(adapter.providerKey, adapter);
  }

  registerCertificateProvider(adapter: CertificateSigningProviderAdapter) {
    this.certProviders.set(adapter.providerKey, adapter);
  }

  getKycProvider(key?: string | null): KycProviderAdapter {
    return (key && this.kycProviders.get(key)) || this.kycProviders.get("unconfigured")!;
  }

  getCertificateProvider(key?: string | null): CertificateSigningProviderAdapter {
    return (key && this.certProviders.get(key)) || this.certProviders.get("unconfigured")!;
  }
}

export const highAssuranceRegistry = new HighAssuranceRegistry();