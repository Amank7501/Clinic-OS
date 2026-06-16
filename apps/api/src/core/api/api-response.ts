export class ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };

  private constructor(success: boolean, data?: T, error?: any) {
    this.success = success;
    if (data !== undefined) this.data = data;
    if (error !== undefined) this.error = error;
  }

  static success<T>(data?: T): ApiResponse<T> {
    return new ApiResponse<T>(true, data);
  }

  static error(message: string, code: string = 'INTERNAL_ERROR', details?: any): ApiResponse<any> {
    return new ApiResponse<any>(false, undefined, { code, message, details });
  }
}
