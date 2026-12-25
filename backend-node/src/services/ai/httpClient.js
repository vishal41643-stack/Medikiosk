import { logger } from "../../config/logger.js";
import {
  AppError,
  BadGatewayError,
  ServiceUnavailableError,
} from "../../utils/errors.js";

/**
 * Shared HTTP client for communicating with internal Python AI services
 * and external AI providers with timeouts, safe retries, and normalized errors.
 */
export async function requestJson({
  service,
  url,
  method = "GET",
  headers = {},
  body = undefined,
  timeoutMs = 15000,
  retries = 0,
  fetchImpl = fetch,
}) {
  let attempt = 0;
  let lastError = null;

  while (attempt <= retries) {
    attempt += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startTime = Date.now();

    try {
      const requestHeaders = { ...headers };
      let payload = body;

      if (
        body !== undefined &&
        body !== null &&
        typeof body === "object" &&
        !(body instanceof FormData) &&
        !(body instanceof Uint8Array)
      ) {
        requestHeaders["Content-Type"] =
          requestHeaders["Content-Type"] || "application/json";
        payload = JSON.stringify(body);
      }

      const response = await fetchImpl(url, {
        method,
        headers: requestHeaders,
        body: payload,
        signal: controller.signal,
      });

      const durationMs = Date.now() - startTime;
      logger.info(
        { service, method, status: response.status, durationMs },
        "AI service call completed"
      );

      if (!response.ok) {
        let errorDetail = `Upstream ${service} error (${response.status})`;
        try {
          const errJson = await response.json();
          if (errJson?.detail) {
            errorDetail = errJson.detail;
          }
        } catch {
          // keep default message if upstream didn't return JSON
        }

        if (response.status >= 400 && response.status < 500) {
          throw new AppError(response.status, errorDetail);
        }
        throw new BadGatewayError(errorDetail);
      }

      return await response.json();
    } catch (err) {
      if (err instanceof AppError) {
        if (err.statusCode < 500 || attempt > retries) {
          throw err;
        }
        lastError = err;
        continue;
      }

      if (err?.name === "AbortError") {
        lastError = new ServiceUnavailableError(
          `${service} request timed out after ${timeoutMs}ms`
        );
      } else {
        lastError = new ServiceUnavailableError(
          `Unable to reach ${service}: ${err?.message || "network error"}`
        );
      }

      logger.warn(
        { service, attempt, err: lastError.detail },
        "AI service transport error"
      );

      if (attempt > retries) {
        throw lastError;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError || new ServiceUnavailableError(`${service} failed`);
}

export async function requestBinary({
  service,
  url,
  method = "POST",
  headers = {},
  body = undefined,
  timeoutMs = 20000,
  fetchImpl = fetch,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const startTime = Date.now();

  try {
    const requestHeaders = { ...headers };
    let payload = body;
    if (
      body !== undefined &&
      body !== null &&
      typeof body === "object" &&
      !(body instanceof FormData) &&
      !(body instanceof Uint8Array)
    ) {
      requestHeaders["Content-Type"] =
        requestHeaders["Content-Type"] || "application/json";
      payload = JSON.stringify(body);
    }

    const response = await fetchImpl(url, {
      method,
      headers: requestHeaders,
      body: payload,
      signal: controller.signal,
    });

    const durationMs = Date.now() - startTime;
    logger.info(
      { service, method, status: response.status, durationMs },
      "AI binary service call completed"
    );

    if (!response.ok) {
      let errorDetail = `Upstream ${service} error (${response.status})`;
      try {
        const errJson = await response.json();
        if (errJson?.detail) {
          errorDetail = errJson.detail;
        }
      } catch {
        // ignore non-json
      }
      if (response.status >= 400 && response.status < 500) {
        throw new AppError(response.status, errorDetail);
      }
      throw new BadGatewayError(errorDetail);
    }

    const arrayBuffer = await response.arrayBuffer();
    return {
      buffer: Buffer.from(arrayBuffer),
      contentType: response.headers.get("content-type") || "application/octet-stream",
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    if (err?.name === "AbortError") {
      throw new ServiceUnavailableError(
        `${service} request timed out after ${timeoutMs}ms`
      );
    }
    throw new ServiceUnavailableError(
      `Unable to reach ${service}: ${err?.message || "network error"}`
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServiceHealth({
  service,
  url,
  timeoutMs = 3000,
  fetchImpl = fetch,
}) {
  try {
    const data = await requestJson({
      service,
      url,
      method: "GET",
      timeoutMs,
      retries: 0,
      fetchImpl,
    });
    return { status: "ok", details: data };
  } catch (err) {
    return { status: "unavailable", error: err?.detail || err?.message };
  }
}
