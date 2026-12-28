import type { ValidationPipeOptions } from '@nestjs/common';

/** The global pipe's options. Shared with specs, so a DTO is tested against the pipe production runs. */
export const VALIDATION_PIPE_OPTIONS: ValidationPipeOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: {
    enableImplicitConversion: true,
  },
};
