import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download } from 'lucide-react';
import { Modal } from './Modal';
import { promptInstall, useInstallMode } from '../pwa';

export function InstallButton() {
  const mode = useInstallMode();
  const [showSteps, setShowSteps] = useState(false);

  if (!mode) return null;

  return (
    <>
      <button
        type="button"
        className="btn btn-ghost"
        style={{ width: '100%' }}
        onClick={() => (mode === 'prompt' ? void promptInstall() : setShowSteps(true))}
      >
        <Download size={17} aria-hidden="true" />
        Install App
      </button>
      {/* The menu card's backdrop-filter would trap a fixed overlay inside the card */}
      {createPortal(
        <Modal
          isOpen={showSteps}
          title="Install on iPhone / iPad"
          icon={<Download size={20} color="#22d3ee" />}
          onClose={() => setShowSteps(false)}
        >
          <ol style={{ display: 'grid', gap: 10, paddingLeft: 20, textAlign: 'left' }}>
            <li>Tap the browser&apos;s Share button (a square with an up arrow).</li>
            <li>
              Choose <strong>Add to Home Screen</strong>.
            </li>
            <li>
              Tap <strong>Add</strong>, then open the game from its new icon.
            </li>
          </ol>
        </Modal>,
        document.body,
      )}
    </>
  );
}
