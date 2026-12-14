# PulseTrust · Inside the watch

The exploded view is a teaching model of a wrist-worn optical sensor. It combines the sensor specification of a research wristband with the broad construction of a display-equipped smartwatch. Its dimensions, parts layout and assembly movements are illustrative.

## What the measurements came from

The replay uses synchronized recordings from the [PPG-DaLiA study](https://doi.org/10.3390/s19143079). The Empatica E4 wristband supplied the optical and motion signals. A separate chest device supplied ECG reference data. PulseTrust computes its own estimate for the watch face. The two watches represent two activity windows. The pulsing heart icon illustrates the estimated average rate for the eight-second window. The vertical marks in the answer view follow the recorded ECG R peaks. See the [replay methods](README.md) for details.

## What the parts represent

1. **Display.** A glass-fronted assembly shows the estimate and a segment of the recorded pulse waveform. The [iFixit Series 4 teardown](https://www.ifixit.com/Teardown/Apple+Watch+Series+4+Teardown/113044) shows a display lifting away from the case.
2. **Battery.** A rechargeable pouch cell and a short gold flex tail illustrate the power supply. The [Series 4 teardown, steps 5–7](https://www.ifixit.com/Teardown/Apple+Watch+Series+4+Teardown/113044) shows the relationship between display, battery, flex cable and main board. The label and cable routing are design choices.
3. **Circuit board.** The exposed green board separates signal processing and motion sensing so the reader can distinguish their roles. The markings “PT / 01”, “SIGNAL” and “ACC”, component positions, traces, connectors and screw details are invented for clarity. A real design may integrate many functions in a sealed package. The [S4 example](https://www.ifixit.com/Teardown/Apple+Watch+Series+4+Teardown/113044) uses a resin-encapsulated system-in-package. The exposed circuitry here cannot be used as a bill of materials or a working electrical layout.
4. **Optical module.** The [Empatica E4 technical specifications, pages 2 and 4](https://box.empatica.com/documentation/20141119_E4_TechSpecs.pdf) list two green LEDs, two red LEDs, two photodiodes, a 64 Hz optical signal and 32 Hz three-axis acceleration. The counts and colours follow that reference. The separated windows, spacing and simultaneous glow make the parts easier to identify. They carry no information about actual LED drive timing, light intensity or sensor performance.

The optical windows face the wrist in the closed watch, consistent with the [rear optical assembly in this iFixit teardown](https://www.ifixit.com/Teardown/Apple+Watch+Teardown/40655). Near full extension the module turns toward the reader so its skin-facing side is visible. Spacing, rotation and inspection highlights are presentation effects. The animation omits unrelated functions, internal connections and sealing details. It is unsuitable as a disassembly procedure or as a comparison of commercial products.
