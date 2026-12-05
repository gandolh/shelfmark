import { hasZodFastifySchemaValidationErrors, ResponseSerializationError } from "@fastify/type-provider-zod";
import type { FastifyError, FastifyPluginAsync, FastifyReply } from "fastify";
import fp from "fastify-plugin";
import { z } from "zod";
import { ApiError, ERROR_STATUS, errorBody, type ErrorBody, type ErrorCode } from "../lib/api-error.js";

export function sendError(reply: FastifyReply, code: ErrorCode, message: string): FastifyReply {
  return reply.code(ERROR_STATUS[code]).send(errorBody(code, message));
}

function describeIssue(path: string, message: string | undefined): string {
  const text = message ?? "The request is not valid.";
  return path ? `${path}: ${text}` : text;
}

function statusOf(error: unknown): number | undefined {
  const status = (error as Partial<FastifyError> | null)?.statusCode;
  return typeof status === "number" ? status : undefined;
}

export interface MappedError {
  status: number;
  body: ErrorBody;
  fault?: "reply" | "unhandled";
}

export function mapError(error: unknown): MappedError {
  if (error instanceof ApiError) {
    return { status: ERROR_STATUS[error.code], body: errorBody(error.code, error.message) };
  }

  if (hasZodFastifySchemaValidationErrors(error)) {
    const issue = error.validation[0];
    const path = (issue?.instancePath ?? "").split("/").filter(Boolean).join(".");
    return { status: 400, body: errorBody("validation", describeIssue(path, issue?.message)) };
  }

  if (error instanceof z.core.$ZodError) {
    const issue = error.issues[0];
    return {
      status: 400,
      body: errorBody("validation", describeIssue(issue?.path.map(String).join(".") ?? "", issue?.message)),
    };
  }

  const status = statusOf(error);
  if (status !== undefined && status >= 400 && status < 500) {
    const message = error instanceof Error ? error.message : "The request is not valid.";
    return { status, body: errorBody(status === 404 ? "not_found" : "validation", message) };
  }

  const fault = error instanceof ResponseSerializationError ? "reply" : "unhandled";
  return { status: 500, body: errorBody("internal", "The server hit an error. Try again in a moment."), fault };
}

const errorHandling: FastifyPluginAsync = async (app) => {
  app.setErrorHandler((error: unknown, request, reply) => {
    const { status, body, fault } = mapError(error);
    if (error instanceof ResponseSerializationError) {
      request.log.error(
        { err: { name: error.name, code: error.code } },
        `${error.method} ${error.url}: the reply doesn't match its schema`,
      );
    } else if (fault === "unhandled") {
      request.log.error({ err: error }, "unhandled error");
    }
    return reply.code(status).send(body);
  });

  app.setNotFoundHandler((_request, reply) => sendError(reply, "not_found", "There is no such route."));
};

export const errors = fp(errorHandling, { name: "errors" });
