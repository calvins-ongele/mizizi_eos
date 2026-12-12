type DocProcessingJobData = {
  jobType: "CONVERT_DOCX_TO_PDF" | "RENDER_TEMPLATE_TO_PDF";
  organizationUuid: string;
  contractId: number;
  contractUuid: string;
  documentId: number;
  versionNumber: number;
  sourceVersionId: number;
  sourceStorageDriver: "local" | "s3";
  sourceStoragePath: string;
  baseFilename: string;
  templatePayload?: {
    htmlBody: string;
    cssStyles?: string | null;
    variables: Record<string, unknown>;
  };
}