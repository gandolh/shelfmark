import { ResponseSerializationError, serializerCompiler } from "@fastify/type-provider-zod";
import type { z } from "zod";

export function serialize(schema: z.ZodType, body: unknown): string {
  return serializerCompiler({ schema, method: "GET", url: "/api/test", httpStatus: "200" })(body);
}

export function serializationFailure(schema: z.ZodType, body: unknown): ResponseSerializationError {
  try {
    serialize(schema, body);
  } catch (error) {
    if (error instanceof ResponseSerializationError) return error;
    throw error;
  }
  throw new Error("expected the body to fail its response schema");
}
