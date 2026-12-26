import bowing from './assets/bowing.png';
import chladni from './assets/chladni.jpg';
import dieAkustik from './assets/die-akustik.jpg';
import plate500 from './assets/plate-500.jpg';
import plate1000 from './assets/plate-1000.jpg';
import plate2000 from './assets/plate-2000.jpg';
import plate4000 from './assets/plate-4000.jpg';

const PLATES = [
  { tone: 500, src: plate500 },
  { tone: 1000, src: plate1000 },
  { tone: 2000, src: plate2000 },
  { tone: 4000, src: plate4000 },
];

/** What a Chladni plate is, who found its figures and who explained them. */
export const Info = () => (
  <article className="info-text">
    <h2>The Chladni Plate</h2>
    <p>
      When a metal plate rings, it bends in a pattern of standing waves, and along some lines it does not move at all.
      Sand makes the pattern visible: it is thrown off wherever the plate swings and gathers on the lines where it
      stands still. Every tone at which the plate resonates draws its own figure.
    </p>
    <p>
      The figures are named after Ernst Florens Friedrich Chladni (1756-1827), who took a degree in law before he turned
      to sound. He drew a violin bow along the edge of a plate covered with sand and published the figures in 1787 in
      ‘Entdeckungen über die Theorie des Klanges’ (Discoveries in the Theory of Sound). Robert Hooke had already seen
      such patterns in 1680, in flour on a glass plate.
    </p>

    {/* side by side at the same height: each grows by its aspect ratio */}
    <div className="info-images">
      <figure style={{ flex: 389 / 440 }}>
        <img src={chladni} alt="Portrait of Ernst Chladni" />
        <figcaption>Ernst Chladni, around 1825</figcaption>
      </figure>
      <figure style={{ flex: 440 / 438 }}>
        <img src={bowing} alt="A hand draws a bow along the edge of a plate with sand on it, another holds the plate" />
        <figcaption>Bowing a Chladni plate (1879)</figcaption>
      </figure>
    </div>

    <p>
      In 1808 Chladni showed his figures at the Paris Academy of Sciences, with Napoleon in the audience, and Napoleon
      set a prize for their mathematical explanation. In the end Sophie Germain was the only one to compete. It took her
      three attempts, and in 1816 she became the first woman to win a prize of the Academy, though she did not appear at
      the ceremony. Her equation for the bending plate was right, but her results did not yet match the experiments
      well.
    </p>
    <p>
      The Swiss physicist Walther Ritz finally worked out the figures of a square plate with free edges in 1909, with a
      method he invented for this very problem and that engineers still use. His figures matched Chladni’s drawings.
      Higher tones draw more and finer lines: for twice as many lines, a plate needs about four times the frequency. And
      where it is held decides which figures it can show: a plate shaken in its centre only shows figures that look the
      same from all four sides.
    </p>

    <div className="info-images">
      <figure className="single">
        <img src={dieAkustik} alt="A page of drawn figures of square plates" />
        <figcaption>Square plates in Chladni’s ‘Die Akustik’ (1802)</figcaption>
      </figure>
    </div>

    <p>
      Here the plate is computed with Ritz’s method, and the tone you choose shakes it from the centre. These are
      figures of the square plate it starts with (20,000 grains).
    </p>

    <div className="info-images info-plates">
      {PLATES.map(({ tone, src }) => (
        <figure key={tone}>
          <img src={src} alt={`The computed plate at ${tone} Hz`} />
          <figcaption>{tone} Hz</figcaption>
        </figure>
      ))}
    </div>
  </article>
);
