import Phaser from 'phaser';

const FORECAST_URL =
  'https://api.open-meteo.com/v1/forecast?latitude=44.64969&longitude=-93.24272&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FChicago';

type CurrentWeather = {
  temperature_2m: number;
  apparent_temperature: number;
  weather_code: number;
  wind_speed_10m: number;
};

const conditions: Record<number, string> = {
  0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Cloudy',
  45: 'Fog', 48: 'Icy fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle',
  56: 'Freezing drizzle', 57: 'Heavy freezing drizzle',
  61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Heavy freezing rain',
  71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains',
  80: 'Light showers', 81: 'Showers', 82: 'Heavy showers',
  85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm',
  96: 'Thunderstorm, hail', 99: 'Severe thunderstorm, hail',
};

export function showWeather(scene: Phaser.Scene): void {
  const width = scene.scale.width;
  const panel = scene.add.rectangle(width - 4, 4, 128, 47, 0x17152a, 0.92)
    .setOrigin(1, 0)
    .setStrokeStyle(1, 0x8b708d)
    .setDepth(50)
    .setScrollFactor(0);
  const text = scene.add.text(width - 10, 9, 'LAKEVILLE 55044\nLoading weather...', {
    fontFamily: 'monospace',
    fontSize: '7px',
    color: '#f4f0e6',
    lineSpacing: 3,
  }).setOrigin(1, 0).setDepth(51).setScrollFactor(0);

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    panel.destroy();
    text.destroy();
  });

  const refresh = async () => {
    try {
      const response = await fetch(FORECAST_URL);
      if (!response.ok) throw new Error('Weather unavailable');
      const data = await response.json() as { current: CurrentWeather };
      if (!scene.sys.isActive()) return;
      const current = data.current;
      const description = conditions[current.weather_code] ?? 'Changing conditions';
      text.setText(
        `LAKEVILLE 55044\n${Math.round(current.temperature_2m)}°F  ${description}\nFeels ${Math.round(current.apparent_temperature)}°  Wind ${Math.round(current.wind_speed_10m)} mph`,
      );
    } catch {
      if (scene.sys.isActive()) text.setText('LAKEVILLE 55044\nWeather unavailable');
    }
  };

  void refresh();
  scene.time.addEvent({ delay: 300_000, loop: true, callback: refresh });
}
