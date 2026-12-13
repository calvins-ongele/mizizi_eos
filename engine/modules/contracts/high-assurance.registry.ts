import {
  CertificateSigningProviderAdapter,
  KycProviderAdapter,
} from "../../types/high-assurance.types";

class UnconfiguredKycAdapter implements KycProviderAdapter {
  readonly providerKey = "unconfigured";
  async initiateVerification(): Promise<never> {
    throw new Error("No KYC ID verification provider is configured for this organization.");
  }
  async checkVerificationStatus(): Promise<never> {
    throw new Error("No KYC ID verification provider is configured for this organization.");
  }
}

class UnconfiguredCertificateAdapter implements CertificateSigningProviderAdapter {
  readonly providerKey = "unconfigured";
  async signDocumentDigest(): Promise<never> {
    throw new Error("No digital certificate signing provider is configured for this organization.");
  }
}

class HighAssuranceRegistry {
  private kycProviders = new Map<string, KycProviderAdapter>();
  private certProviders = new Map<string, CertificateSigningProviderAdapter>();

  constructor() {
    const unconfiguredKyc = new UnconfiguredKycAdapter();
    const unconfiguredCert = new UnconfiguredCertificateAdapter();
    this.kycProviders.set(unconfiguredKyc.providerKey, unconfiguredKyc);
    this.certProviders.set(unconfiguredCert.providerKey, unconfiguredCert);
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