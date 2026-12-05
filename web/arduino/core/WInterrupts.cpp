// attachInterrupt() and detachInterrupt() for the ATmega328P's INT0 (pin 2) and
// INT1 (pin 3), which the prebuilt Arduino core in @horang-corp/avr-gcc-wasm leaves
// out. repath's own code, under its MIT licence, from the ATmega328P datasheet
// (section 13, "External Interrupts"); the names and modes are the Arduino core's,
// declared in Arduino.h with C linkage.
//
// Compiled only for a sketch that names one of them, so that a sketch writing its
// own ISR(INT0_vect) does not meet a second one.

#include <Arduino.h>
#include <avr/interrupt.h>

static void (*volatile handlers[2])(void);

// LOW, CHANGE, FALLING and RISING are 0 to 3, which are the datasheet's sense
// codes for ISCn1:ISCn0 as they stand: INT0's at bits 1-0 of EICRA, INT1's at 3-2.
void attachInterrupt(uint8_t number, void (*handler)(void), int mode) {
	if (number > 1) return;
	uint8_t mask = _BV(number);
	uint8_t shift = number * 2;
	uint8_t sreg = SREG;
	cli();
	// Changing the sense bits can trigger the interrupt while it is enabled.
	EIMSK &= ~mask;
	handlers[number] = handler;
	EICRA = (EICRA & ~(3 << shift)) | ((mode & 3) << shift);
	EIMSK |= mask;
	SREG = sreg;
}

void detachInterrupt(uint8_t number) {
	if (number > 1) return;
	uint8_t sreg = SREG;
	cli();
	EIMSK &= ~_BV(number);
	handlers[number] = nullptr;
	SREG = sreg;
}

ISR(INT0_vect) {
	if (handlers[0]) handlers[0]();
}

ISR(INT1_vect) {
	if (handlers[1]) handlers[1]();
}
