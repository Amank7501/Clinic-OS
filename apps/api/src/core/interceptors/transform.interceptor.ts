import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ApiResponse } from '../api/api-response';

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, ApiResponse<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<ApiResponse<T>> {
    return next.handle().pipe(
      map(data => {
        // If data is already an ApiResponse (e.g. proxy logic), pass it directly.
        if (data && typeof data === 'object' && 'success' in data && 'error' in data && 'data' in data) {
          return data;
        }
        return ApiResponse.success(data);
      })
    );
  }
}
