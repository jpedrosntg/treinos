import { Scale } from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';

export function LicensesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-blue-400" />
          Licenças e créditos
        </span>
      }
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5 text-sm">
        <section>
          <h3 className="font-semibold text-[#f3f4f6]">react-native-body-highlighter (v3.1.3)</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#9ca3af]">
            Traçados SVG do corpo humano usados na miniatura dos músculos, extraídos de{' '}
            <a
              href="https://github.com/HichamELBSI/react-native-body-highlighter"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 underline"
            >
              github.com/HichamELBSI/react-native-body-highlighter
            </a>
            . Usados sem código React Native; apenas os dados vetoriais com cores aplicadas pelo app.
          </p>
          <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-[#252c3d] bg-[#0b0d12] p-3 font-mono text-[11px] leading-relaxed text-[#9ca3af]">{`MIT License

Copyright (c) 2022 ELABBASSI Hicham

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`}</pre>
        </section>

        <section>
          <h3 className="font-semibold text-[#f3f4f6]">Lucide React</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#9ca3af]">
            Ícones da interface.{' '}
            <a
              href="https://lucide.dev/license"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 underline"
            >
              lucide.dev/license
            </a>
          </p>
          <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-[#252c3d] bg-[#0b0d12] p-3 font-mono text-[11px] leading-relaxed text-[#9ca3af]">{`ISC License

Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT). All other copyright (c) for Lucide are held by Lucide Contributors 2022.

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS.`}</pre>
        </section>

        <section>
          <h3 className="font-semibold text-[#f3f4f6]">Firebase JavaScript SDK &amp; reCAPTCHA Enterprise</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#9ca3af]">
            Login, banco de dados, App Check e IA. Licenciado sob Apache License 2.0 (
            <a
              href="https://github.com/firebase/firebase-js-sdk/blob/main/LICENSE"
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 underline"
            >
              texto completo
            </a>
            ). O uso dos serviços Firebase e reCAPTCHA Enterprise segue a Política de Privacidade e os Termos de Serviço do Google.
          </p>
        </section>

        <Button variant="secondary" fullWidth onClick={onClose}>
          Fechar
        </Button>
      </div>
    </Modal>
  );
}
