// Fallback for non-Metro resolvers (e.g. tsc). Metro picks entry.web.ts on web
// and entry.native.ts on iOS/Android.
import { bootRouter } from './boot';

bootRouter();
