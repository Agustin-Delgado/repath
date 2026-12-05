// The ATmega328P's 1 KB data EEPROM, for sketches written against the Arduino
// EEPROM library: EEPROM.read, write, update, get, put and length, EEPROM[i] as a
// byte that can be read, assigned and changed in place, and a range-for over the
// cells. Those names are kept so that sketches compile unchanged; the code is
// repath's own, under its MIT licence, from the ATmega328P datasheet (section 8.6,
// "EEPROM Data Memory").
//
// The cells are reached through EEAR, EEDR and EECR directly, not through
// avr-libc's eeprom_* functions: those live in the per-device library, which the
// in-browser compiler does not have.

#ifndef EEPROM_h
#define EEPROM_h

#include <stddef.h>
#include <inttypes.h>
#include <avr/io.h>
#include <avr/interrupt.h>

namespace repath_eeprom {

// Leave interrupts enabled while waiting if possible. An ISR may start a write
// just before cli(), so check again before touching the address or data.
inline uint8_t lockWhenReady() {
	for (;;) {
		while (EECR & _BV(EEPE)) {}
		uint8_t sreg = SREG;
		cli();
		if (!(EECR & _BV(EEPE))) return sreg;
		SREG = sreg;
	}
}

inline uint8_t load(uint16_t address) {
	uint8_t sreg = lockWhenReady();
	EEAR = address;
	EECR |= _BV(EERE);
	uint8_t value = EEDR;
	SREG = sreg;
	return value;
}

// Select erase and write in one go (about 3.4 ms) in case a sketch changed EEPM.
inline void program(uint16_t address, uint8_t value) {
	uint8_t sreg = lockWhenReady();
	EECR &= ~(_BV(EEPM1) | _BV(EEPM0));
	EEAR = address;
	EEDR = value;
	// Consecutive sbi instructions set EEPE within four cycles of EEMPE.
	__asm__ __volatile__("sbi %0, %1\n\tsbi %0, %2"
		: : "I"(_SFR_IO_ADDR(EECR)), "I"(EEMPE), "I"(EEPE) : "memory");
	SREG = sreg;
}

// A cell wears out after about 100 000 writes: one that already holds the value is left alone.
inline void store(uint16_t address, uint8_t value) {
	if (load(address) != value) program(address, value);
}

} // namespace repath_eeprom

class EEPROMCell {
public:
	EEPROMCell(int address) : index(address) {}
	EEPROMCell(const EEPROMCell &) = default;

	operator uint8_t() const { return repath_eeprom::load(index); }
	uint8_t operator*() const { return repath_eeprom::load(index); }

	EEPROMCell &update(uint8_t value) {
		repath_eeprom::store(index, value);
		return *this;
	}
	EEPROMCell &operator=(uint8_t value) {
		repath_eeprom::program(index, value);
		return *this;
	}
	EEPROMCell &operator=(const EEPROMCell &other) { return *this = uint8_t(other); }

#define REPATH_EEPROM_ASSIGN(op) \
	EEPROMCell &operator op##=(uint8_t value) { return *this = uint8_t(uint8_t(*this) op value); }
	REPATH_EEPROM_ASSIGN(+)
	REPATH_EEPROM_ASSIGN(-)
	REPATH_EEPROM_ASSIGN(*)
	REPATH_EEPROM_ASSIGN(/)
	REPATH_EEPROM_ASSIGN(%)
	REPATH_EEPROM_ASSIGN(&)
	REPATH_EEPROM_ASSIGN(|)
	REPATH_EEPROM_ASSIGN(^)
	REPATH_EEPROM_ASSIGN(<<)
	REPATH_EEPROM_ASSIGN(>>)
#undef REPATH_EEPROM_ASSIGN

	EEPROMCell &operator++() { return *this = uint8_t(*this) + 1; }
	EEPROMCell &operator--() { return *this = uint8_t(*this) - 1; }
	uint8_t operator++(int) {
		uint8_t old = *this;
		*this = old + 1;
		return old;
	}
	uint8_t operator--(int) {
		uint8_t old = *this;
		*this = old - 1;
		return old;
	}

	// Public, as in the Arduino library, for the sketches that read it.
	int index;
};

// The Arduino library's type names, for the sketches that spell them out.
typedef EEPROMCell EERef;

class EEPROMPosition {
public:
	EEPROMPosition(int address) : index(address) {}
	operator int() const { return index; }
	EERef operator*() const { return EERef(index); }
	EEPROMPosition &operator=(int address) {
		index = address;
		return *this;
	}
	EEPROMPosition &operator++() {
		++index;
		return *this;
	}
	EEPROMPosition &operator--() {
		--index;
		return *this;
	}
	EEPROMPosition operator++(int) {
		EEPROMPosition old = *this;
		++*this;
		return old;
	}
	EEPROMPosition operator--(int) {
		EEPROMPosition old = *this;
		--*this;
		return old;
	}
	bool operator!=(const EEPROMPosition &other) const { return index != other.index; }

	// Public, as in the Arduino library, for the sketches that read it.
	int index;
};

typedef EEPROMPosition EEPtr;

class EEPROMMemory {
public:
	EEPROMCell operator[](int address) { return EEPROMCell(address); }
	uint8_t read(int address) { return repath_eeprom::load(address); }
	void write(int address, uint8_t value) { repath_eeprom::program(address, value); }
	void update(int address, uint8_t value) { repath_eeprom::store(address, value); }
	uint16_t length() { return E2END + 1; }
	EEPROMPosition begin() { return EEPROMPosition(0); }
	EEPROMPosition end() { return EEPROMPosition(length()); }

	// Any value, byte by byte from `address` up, as it lies in RAM.
	template <typename T> T &get(int address, T &value) {
		uint8_t *bytes = reinterpret_cast<uint8_t *>(&value);
		for (size_t i = 0; i < sizeof(T); i++) bytes[i] = repath_eeprom::load(address + i);
		return value;
	}
	template <typename T> const T &put(int address, const T &value) {
		const uint8_t *bytes = reinterpret_cast<const uint8_t *>(&value);
		for (size_t i = 0; i < sizeof(T); i++) repath_eeprom::store(address + i, bytes[i]);
		return value;
	}
};

typedef EEPROMMemory EEPROMClass;

static EEPROMMemory EEPROM;

#endif
