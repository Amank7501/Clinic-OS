import { ExceptionFilter, Catch, ArgumentsHost, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { ApiResponse } from '../api/api-response';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'An unexpected system error occurred.';
    let details = undefined;

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse() as any;
      
      // Map DomainExceptions strictly
      if (typeof res === 'object' && res.error) {
        code = res.error;
        message = res.message;
        if (res.details) details = res.details;
      } else {
        // Standard Nest HttpExceptions (e.g., failed DTO validation)
        code = 'BAD_REQUEST';
        message = typeof res === 'string' ? res : res.message || message;
        if (Array.isArray(res.message)) {
          details = res.message;
          message = 'Validation failed';
        }
      }
    } else {
      // Logic for unexpected generic Error
      // Capture into Sentry naturally in a real infrastructure
      console.error('Unhandled System Error:', exception);
      // Suppress stack trace in response
    }

    const payload = ApiResponse.error(message, code, details);
    
    response.status(status).json(payload);
  }
}
