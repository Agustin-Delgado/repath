// repath's own code under its MIT licence, written from the HD44780 datasheet
// and the common PCF8574 backpack wiring. The public names are kept for
// compatibility with sketches written for the LiquidCrystal_I2C library.

#ifndef REPATH_LIQUIDCRYSTAL_I2C_H
#define REPATH_LIQUIDCRYSTAL_I2C_H

#include <Print.h>

#define LCD_5x8DOTS 0x00
#define LCD_5x10DOTS 0x04

class LiquidCrystal_I2C : public Print {
public:
	LiquidCrystal_I2C(uint8_t address, uint8_t cols, uint8_t rows,
		uint8_t charsize = LCD_5x8DOTS);

	void init();
	void begin();
	void begin(uint8_t cols, uint8_t rows, uint8_t charsize = LCD_5x8DOTS);

	void clear();
	void home();
	void setCursor(uint8_t col, uint8_t row);
	void noDisplay();
	void display();
	void noBlink();
	void blink();
	void noCursor();
	void cursor();
	void scrollDisplayLeft();
	void scrollDisplayRight();
	void leftToRight();
	void rightToLeft();
	void autoscroll();
	void noAutoscroll();

	void noBacklight();
	void backlight();
	void setBacklight(uint8_t on);

	void createChar(uint8_t location, uint8_t charmap[]);
	void createChar(uint8_t location, const char *charmap);
	void command(uint8_t value);
	virtual size_t write(uint8_t value);
	using Print::write;

	void printLeft() { rightToLeft(); }
	void printRight() { leftToRight(); }
	void shiftIncrement() { autoscroll(); }
	void shiftDecrement() { noAutoscroll(); }
	void blink_on() { blink(); }
	void blink_off() { noBlink(); }
	void cursor_on() { cursor(); }
	void cursor_off() { noCursor(); }
	void load_custom_character(uint8_t location, uint8_t *charmap) {
		createChar(location, charmap);
	}
	void printstr(const char str[]) { print(str); }

private:
	void writePort(uint8_t pins);
	void latchNibble(uint8_t nibble, bool characterData);
	void transferByte(uint8_t value, bool characterData);

	uint8_t i2cAddress_;
	uint8_t columnCount_;
	uint8_t rowCount_;
	uint8_t characterSize_;
	uint8_t displayFlags_;
	uint8_t entryFlags_;
	bool lightEnabled_;
	bool wireStarted_;
};

#endif
