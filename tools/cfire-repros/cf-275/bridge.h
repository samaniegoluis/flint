#pragma once
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif
typedef struct counter counter;
counter *counter_open(int64_t start);
int64_t counter_next(counter *c);
void counter_close(counter *c);
#ifdef __cplusplus
}
#endif
