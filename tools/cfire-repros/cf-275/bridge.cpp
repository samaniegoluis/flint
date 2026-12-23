#include "bridge.h"

struct counter { int64_t n; };
counter *counter_open(int64_t start) { return new counter{start}; }
int64_t counter_next(counter *c) { return ++c->n; }
void counter_close(counter *c) { delete c; }
