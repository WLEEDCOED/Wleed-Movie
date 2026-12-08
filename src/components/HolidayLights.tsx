export default function HolidayLights() {
  return (
    <span className="holiday-lights" aria-hidden="true">
      {Array.from({ length: 18 }, (_, index) => <span className="holiday-bulb" key={index} />)}
    </span>
  );
}
