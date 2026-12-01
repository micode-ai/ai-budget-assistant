import { Logger } from '@nestjs/common';
export declare function logFireAndForget(logger: Logger, context: string): (err: unknown) => void;
