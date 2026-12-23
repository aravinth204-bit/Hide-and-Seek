import { useState } from 'react';
import { Heart } from 'lucide-react';
import { Modal } from './Modal';

const BY = { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' };
const BY_NC = { name: 'CC BY-NC 4.0', url: 'https://creativecommons.org/licenses/by-nc/4.0/' };
const STANDARD = { name: 'Sketchfab Standard', url: 'https://sketchfab.com/licenses' };

/** These licenses require naming the author in the game. From the metadata inside each file. */
const MODELS = [
  { title: 'dog', author: 'neighbor', id: 'e395f26615ca445ab32f01ded17ff3bf', license: BY },
  {
    title: 'An Animated Cat',
    author: 'Evil_Katz',
    id: 'aec25699660043a29595f9572149d1e8',
    license: BY,
  },
  {
    title: 'Cat by Sumpitueslag',
    author: 'photon (that one larry)',
    id: '93ea9cf8b1ea4f74ad5ee47447f336f1',
    license: BY,
  },
  {
    title: 'Chicken - Stylized 3D Model',
    author: 'AnimalMesh 3D',
    id: 'cf5bdf537e6a4f86af8261dae2605d2d',
    license: BY_NC,
  },
  {
    title: 'Low poly Realistic Rat',
    author: 'iRahulRajput',
    id: 'a1d7eabc3d704e5e929d695904bd8f42',
    license: BY,
  },
  {
    title: 'Realistic Common quail Bird',
    author: 'iRahulRajput',
    id: '902dfc2a95a24e988c6a961c61a0c6b5',
    license: BY,
  },
  {
    title: 'Old Indian Village house',
    author: 'nayan pachori',
    id: '376e23ca082649229171c6c46b6b9939',
    license: BY,
  },
  {
    title: 'Old village house',
    author: 'danblood',
    id: '2db0a0a28fd640e7add16b6a54541e8f',
    license: BY,
  },
  {
    title: 'Loly ploy village house',
    author: 'AlvaWong',
    id: '731dd5c2dbbc4eb2b200f20ebe0ee4df',
    license: BY,
  },
  { title: 'Tree low poly', author: '00amza', id: '73201f05280d48dcb10ed4ca362d69f8', license: BY },
  {
    title: 'Anime Nature Tree 01',
    author: 'JABAMI Production',
    id: '177e81f556564fc9a9a64e9d55c30ae4',
    license: STANDARD,
  },
  {
    title: 'Jabami Anime Tree v1',
    author: 'JABAMI Production',
    id: '1f4eef944c85475eb2be3b36be4b6e4d',
    license: STANDARD,
  },
  {
    title: 'Jabami Anime Tree v2',
    author: 'JABAMI Production',
    id: '2b04272463c2451690964946210418ef',
    license: STANDARD,
  },
];

export function Credits() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button type="button" className="credits-link" onClick={() => setIsOpen(true)}>
        Credits
      </button>
      <Modal
        isOpen={isOpen}
        title="Credits"
        icon={<Heart size={20} color="#22d3ee" />}
        onClose={() => setIsOpen(false)}
      >
        <ul className="credits-list">
          {MODELS.map(({ title, author, id, license }) => (
            <li key={id}>
              <a href={`https://sketchfab.com/models/${id}`} target="_blank" rel="noreferrer">
                {title}
              </a>{' '}
              by {author} (
              <a href={license.url} target="_blank" rel="noreferrer">
                {license.name}
              </a>
              )
            </li>
          ))}
        </ul>
        <p>Resized, recompressed and simplified for phones.</p>
        <p>
          Voices: AI speech made with{' '}
          <a href="https://huggingface.co/rhasspy/piper-voices" target="_blank" rel="noreferrer">
            Piper
          </a>
          , trained on{' '}
          <a href="https://openslr.org/65/" target="_blank" rel="noreferrer">
            Google&apos;s Tamil speech data
          </a>{' '}
          (
          <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">
            CC BY-SA 4.0
          </a>
          ).
        </p>
      </Modal>
    </>
  );
}
