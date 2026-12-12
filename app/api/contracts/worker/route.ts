import { fail, ok } from "@/engine/core/http/responses";

export async function GET(req: Request) {
    try {
        if (
        process.env.NEXT_RUNTIME === "nodejs" &&
        process.env.ENABLE_BULLMQ_WORKER === "true"
    ) {
        const { startContractDocumentWorker } = await import(
        "@/engine/workers/document-conversion.worker"
        );
        startContractDocumentWorker();
    }

    return ok(1);

  } catch (e) {
    return fail(e);
  }
}