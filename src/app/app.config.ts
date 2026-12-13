import { provideHttpClient, withInterceptors }
  from '@angular/common/http';
import { jwtInterceptor } from './interceptors/jwt.interceptors';

export const appConfig = {
  providers: [
    provideHttpClient(
      withInterceptors([jwtInterceptor])
    )
  ]
};