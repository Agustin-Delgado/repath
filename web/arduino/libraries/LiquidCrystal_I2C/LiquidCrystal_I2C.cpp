// repath's own MIT implementation of the HD44780 on a PCF8574 backpack.

#include "LiquidCrystal_I2C.h"
#include <Arduino.h>
#include <Wire.h>

namespace {

// PCF8574 wiring: P0 selects data, P2 clocks it, and P3 lights the backlight.
// P1 (R/W) stays low. The upper four pins carry the nibble.
constexpr uint8_t RegisterSelectPin = 1 << 0;
constexpr uint8_t EnablePin = 1 << 2;
constexpr uint8_t BacklightPin = 1 << 3;

constexpr uint8_t ClearDisplay = 0x01;
constexpr uint8_t ReturnHome = 0x02;
constexpr uint8_t EntryMode = 0x04;
constexpr uint8_t IncrementAddress = 0x02;
constexpr uint8_t ShiftOnWrite = 0x01;
constexpr uint8_t DisplayControl = 0x08;
constexpr uint8_t ShowDisplay = 0x04;
constexpr uint8_t ShowCursor = 0x02;
constexpr uint8_t BlinkCursor = 0x01;
constexpr uint8_t ShiftDisplayLeft = 0x18;
constexpr uint8_t ShiftDisplayRight = 0x1C;
constexpr uint8_t FunctionSet = 0x20;
constexpr uint8_t TwoLineMode = 0x08;
constexpr uint8_t SetCgramAddress = 0x40;
constexpr uint8_t SetDdramAddress = 0x80;

} // namespace

LiquidCrystal_I2C::LiquidCrystal_I2C(uint8_t address, uint8_t cols, uint8_t rows,
	uint8_t charsize)
	: i2cAddress_(address), columnCount_(cols), rowCount_(rows),
	  characterSize_(charsize), displayFlags_(ShowDisplay),
	  entryFlags_(IncrementAddress), lightEnabled_(true), wireStarted_(false) {}

void LiquidCrystal_I2C::init() {
	Wire.begin();
	wireStarted_ = true;
	delay(50);

	// Wake the controller with single strobes before switching to two per byte.
	latchNibble(0x03, false);
	delay(5);
	latchNibble(0x03, false);
	delayMicroseconds(150);
	latchNibble(0x03, false);
	delayMicroseconds(150);
	latchNibble(0x02, false);
	delayMicroseconds(50);

	uint8_t function = FunctionSet;
	if (rowCount_ > 1) {
		function |= TwoLineMode;
	} else if (characterSize_ == LCD_5x10DOTS) {
		function |= LCD_5x10DOTS;
	}
	command(function);
	displayFlags_ = ShowDisplay;
	command(DisplayControl | displayFlags_);
	clear();
	entryFlags_ = IncrementAddress;
	command(EntryMode | entryFlags_);
}

void LiquidCrystal_I2C::begin() {
	lightEnabled_ = true;
	init();
}

void LiquidCrystal_I2C::begin(uint8_t cols, uint8_t rows, uint8_t charsize) {
	columnCount_ = cols;
	rowCount_ = rows;
	characterSize_ = charsize;
	init();
}

void LiquidCrystal_I2C::clear() {
	command(ClearDisplay);
}

void LiquidCrystal_I2C::home() {
	command(ReturnHome);
}

void LiquidCrystal_I2C::setCursor(uint8_t col, uint8_t row) {
	const uint8_t rowOffsets[] = {0x00, 0x40, columnCount_,
		static_cast<uint8_t>(0x40 + columnCount_)};
	const uint8_t rows = rowCount_ == 0 ? 1 : rowCount_;
	if (row >= rows) row = rows - 1;
	if (row >= sizeof(rowOffsets)) row = sizeof(rowOffsets) - 1;
	command(SetDdramAddress | (rowOffsets[row] + col));
}

void LiquidCrystal_I2C::noDisplay() {
	displayFlags_ &= ~ShowDisplay;
	command(DisplayControl | displayFlags_);
}

void LiquidCrystal_I2C::display() {
	displayFlags_ |= ShowDisplay;
	command(DisplayControl | displayFlags_);
}

void LiquidCrystal_I2C::noBlink() {
	displayFlags_ &= ~BlinkCursor;
	command(DisplayControl | displayFlags_);
}

void LiquidCrystal_I2C::blink() {
	displayFlags_ |= BlinkCursor;
	command(DisplayControl | displayFlags_);
}

void LiquidCrystal_I2C::noCursor() {
	displayFlags_ &= ~ShowCursor;
	command(DisplayControl | displayFlags_);
}

void LiquidCrystal_I2C::cursor() {
	displayFlags_ |= ShowCursor;
	command(DisplayControl | displayFlags_);
}

void LiquidCrystal_I2C::scrollDisplayLeft() {
	command(ShiftDisplayLeft);
}

void LiquidCrystal_I2C::scrollDisplayRight() {
	command(ShiftDisplayRight);
}

void LiquidCrystal_I2C::leftToRight() {
	entryFlags_ |= IncrementAddress;
	command(EntryMode | entryFlags_);
}

void LiquidCrystal_I2C::rightToLeft() {
	entryFlags_ &= ~IncrementAddress;
	command(EntryMode | entryFlags_);
}

void LiquidCrystal_I2C::autoscroll() {
	entryFlags_ |= ShiftOnWrite;
	command(EntryMode | entryFlags_);
}

void LiquidCrystal_I2C::noAutoscroll() {
	entryFlags_ &= ~ShiftOnWrite;
	command(EntryMode | entryFlags_);
}

void LiquidCrystal_I2C::noBacklight() {
	setBacklight(0);
}

void LiquidCrystal_I2C::backlight() {
	setBacklight(1);
}

void LiquidCrystal_I2C::setBacklight(uint8_t on) {
	lightEnabled_ = on != 0;
	if (wireStarted_) writePort(0);
}

void LiquidCrystal_I2C::createChar(uint8_t location, uint8_t charmap[]) {
	createChar(location, reinterpret_cast<const char *>(charmap));
}

void LiquidCrystal_I2C::createChar(uint8_t location, const char *charmap) {
	command(SetCgramAddress | ((location & 0x07) << 3));
	for (uint8_t row = 0; row < 8; ++row) {
		write(static_cast<uint8_t>(charmap[row]));
	}
}

void LiquidCrystal_I2C::command(uint8_t value) {
	transferByte(value, false);
	// Bit zero is ignored by Return Home.
	if (value == ClearDisplay || (value & 0xFE) == ReturnHome) {
		delay(2);
	} else {
		delayMicroseconds(50);
	}
}

size_t LiquidCrystal_I2C::write(uint8_t value) {
	transferByte(value, true);
	delayMicroseconds(50);
	return 1;
}

void LiquidCrystal_I2C::writePort(uint8_t pins) {
	if (lightEnabled_) pins |= BacklightPin;
	Wire.beginTransmission(i2cAddress_);
	Wire.write(pins);
	Wire.endTransmission();
}

void LiquidCrystal_I2C::latchNibble(uint8_t nibble, bool characterData) {
	uint8_t pins = (nibble & 0x0F) << 4;
	if (characterData) pins |= RegisterSelectPin;
	writePort(pins);
	writePort(pins | EnablePin);
	delayMicroseconds(1);
	writePort(pins);
}

void LiquidCrystal_I2C::transferByte(uint8_t value, bool characterData) {
	latchNibble(value >> 4, characterData);
	latchNibble(value & 0x0F, characterData);
}
