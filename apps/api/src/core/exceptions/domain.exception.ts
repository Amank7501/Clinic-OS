import { HttpException, HttpStatus } from '@nestjs/common';

export class DomainException extends HttpException {
  constructor(message: string, status: HttpStatus = HttpStatus.BAD_REQUEST, payload?: any) {
    super({ message, ...payload }, status);
  }
}

export class NotFoundException extends DomainException {
  constructor(entity: string) {
    super(`${entity} not found`, HttpStatus.NOT_FOUND);
  }
}

export class ValidationException extends DomainException {
  constructor(errors: string[] | string) {
    super(Array.isArray(errors) ? errors.join(', ') : errors, HttpStatus.UNPROCESSABLE_ENTITY);
  }
}

export class UnauthorizedException extends DomainException {
  constructor(message: string = 'Unauthorized access') {
    super(message, HttpStatus.UNAUTHORIZED);
  }
}

export class ConflictException extends DomainException {
  constructor(message: string = 'Resource conflict detected', payload?: any) {
    super(message, HttpStatus.CONFLICT, payload);
  }
}

export class AuthorizationException extends DomainException {
  constructor(message: string = 'Action not allowed') {
    super(message, HttpStatus.FORBIDDEN);
  }
}
