import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  ArrowLeft, HelpCircle, BookOpen, LayoutTemplate, Download, Camera, FolderOpen, ImageIcon,
  RotateCw, Pencil, Replace, Trash2, GripVertical, Crop, Eye, Settings, Share, PlusSquare, MoreVertical,
  MonitorDown, Smartphone, Monitor, AlertTriangle, Lightbulb, Lock,
} from 'lucide-react';
import { InstallButton } from '@/components/install-button';

export const metadata = { title: 'Help · Inspector Photo Report' };

const IMG = '/photouploader/help/';

function Shot({ src, alt, caption, narrow }: { src: string; alt: string; caption?: string; narrow?: boolean }) {
  return (
    <figure className={`my-4 ${narrow ? 'max-w-md' : ''}`}>
      <img
        src={IMG + src}
        alt={alt}
        loading="lazy"
        className="w-full rounded-lg border border-border shadow-sm bg-muted"
      />
      {caption && <figcaption className="text-xs text-muted-foreground mt-1.5">{caption}</figcaption>}
    </figure>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <div className="flex gap-3 mt-6">
      <span className="w-7 h-7 shrink-0 rounded-full bg-primary text-primary-foreground text-sm font-semibold flex items-center justify-center">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <h4 className="font-semibold">{title}</h4>
        <div className="text-sm text-foreground/90 space-y-2 mt-1 leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

function Note({ kind = 'tip', children }: { kind?: 'tip' | 'warn'; children: ReactNode }) {
  const warn = kind === 'warn';
  return (
    <div className={`my-4 rounded-lg border p-3 text-sm flex gap-2 ${warn ? 'border-amber-300 bg-amber-50 text-amber-900' : 'bg-muted/40'}`}>
      {warn ? <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> : <Lightbulb className="w-4 h-4 shrink-0 mt-0.5 text-primary" />}
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function Section({ id, icon, title, children }: { id: string; icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 pt-10 first:pt-0">
      <h2 className="text-2xl font-display font-bold tracking-tight flex items-center gap-2 border-b pb-2">
        {icon} {title}
      </h2>
      {children}
    </section>
  );
}

/** A small drawing of a browser address bar with the install icon highlighted. */
function BrowserBar({ label }: { label: string }) {
  return (
    <div className="my-3 max-w-md rounded-lg border bg-muted/40 p-2" aria-hidden>
      <div className="flex items-center gap-2 rounded-full bg-background border px-3 py-1.5 text-xs text-muted-foreground">
        <Lock className="w-3 h-3" />
        <span className="flex-1 truncate">208tank.github.io/photouploader</span>
        <span className="rounded-md ring-2 ring-accent bg-accent/15 p-0.5 text-foreground">
          <MonitorDown className="w-4 h-4" />
        </span>
        <MoreVertical className="w-4 h-4" />
      </div>
      <p className="text-[11px] text-muted-foreground mt-1.5 px-1">{label}</p>
    </div>
  );
}

const K = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center gap-1 rounded border bg-muted/60 px-1.5 py-0.5 text-xs font-medium align-middle">
    {children}
  </span>
);

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-50 bg-primary text-primary-foreground shadow-md">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <Link href="/" className="rounded-md p-1.5 hover:bg-white/15" aria-label="Back to sessions">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <HelpCircle className="w-5 h-5" />
          <h1 className="text-base font-display font-bold tracking-tight">Help &amp; how to use</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        <p className="text-muted-foreground">
          Inspector Photo Report turns a folder of inspection photos into a finished Word photo appendix:
          numbered, captioned and laid out on your company letterhead. Everything stays on this device and works offline.
        </p>

        <nav className="mt-5 grid gap-2 sm:grid-cols-3">
          {[
            { href: '#using', icon: <BookOpen className="w-4 h-4" />, t: 'Using the app', d: 'From photos to a Word report' },
            { href: '#templates', icon: <LayoutTemplate className="w-4 h-4" />, t: 'Building a template', d: 'Your letterhead and logo' },
            { href: '#install', icon: <Download className="w-4 h-4" />, t: 'Installing', d: 'Computer, tablet or phone' },
          ].map((x) => (
            <a key={x.href} href={x.href} className="rounded-lg border p-3 hover:bg-muted/50 transition-colors">
              <span className="flex items-center gap-2 font-medium text-primary">{x.icon} {x.t}</span>
              <span className="text-xs text-muted-foreground">{x.d}</span>
            </a>
          ))}
        </nav>

        <div className="mt-10">
          {/* ---------------------------------------------------------------- USING */}
          <Section id="using" icon={<BookOpen className="w-6 h-6 text-primary" />} title="Using the app">
            <Step n={1} title="Create a report session">
              <p>
                On the home screen, click <K>New Report Session</K>, type the job number or a name, and click <K>Create</K>.
                Each session is one report. Your sessions are listed on the home screen, most recent first.
              </p>
              <Shot src="new-session.webp" alt="Creating a new report session" />
            </Step>

            <Step n={2} title="Fill in the report details">
              <p>
                Choose the <strong>Template</strong> (letterhead), then fill in <strong>Client Name</strong>,{' '}
                <strong>Inspection Title</strong>, <strong>Appendix Label</strong> and <strong>Project Reference</strong>.
                These go into the header and footer of every page. They save as you type.
              </p>
              <Note kind="warn">
                <p>Fill in all four fields. With a Word template, any field left blank keeps the template&apos;s sample text in the report.</p>
              </Note>
              <p>
                Tick <K>Include table of contents</K> to add a first page listing every image with its page number.
              </p>
              <Shot src="empty-session.webp" alt="Report details and the empty photo area" />
            </Step>

            <Step n={3} title="Add photos">
              <p>
                Drag photos onto the page, or click <K><Camera className="w-3 h-3" /> Select Photos</K> (later, <K>Add Photos</K>).
                Name your files with a number first and the app orders and captions them for you:
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li><code className="text-xs">001 - Tank Overview.jpg</code> becomes Image 1, caption &ldquo;Tank Overview&rdquo;</li>
                <li><code className="text-xs">012_Shell_to_bottom_weld.jpg</code> becomes Image 12, caption &ldquo;Shell to bottom weld&rdquo;</li>
                <li>Camera names like <code className="text-xs">IMG_1234.jpg</code> get no caption; the report shows &ldquo;Photo n&rdquo; until you type one</li>
              </ul>
              <p>Large photos are shrunk on import so the app stays fast. The toast message tells you how much space that saved.</p>
              <Shot src="photos.webp" alt="Photos imported, numbered and captioned" />
            </Step>

            <Step n={4} title="Caption, reorder and fix photos">
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                <Shot src="photo-card.webp" alt="One photo card and its buttons" narrow />
                <ul className="space-y-2 sm:pt-4">
                  <li><strong>Caption:</strong> type in the box under the photo.</li>
                  <li className="flex gap-2"><GripVertical className="w-4 h-4 shrink-0 mt-0.5" /><span><strong>Reorder:</strong> drag a photo to a new spot. Numbers update automatically.</span></li>
                  <li className="flex gap-2"><RotateCw className="w-4 h-4 shrink-0 mt-0.5" /><span><strong>Rotate</strong> left or right.</span></li>
                  <li className="flex gap-2"><Crop className="w-4 h-4 shrink-0 mt-0.5" /><span><strong>Crop:</strong> trim the edges (see below).</span></li>
                  <li className="flex gap-2"><Pencil className="w-4 h-4 shrink-0 mt-0.5" /><span><strong>Annotate:</strong> draw arrows, circles and boxes (see below).</span></li>
                  <li className="flex gap-2"><Replace className="w-4 h-4 shrink-0 mt-0.5" /><span><strong>Replace</strong> the photo but keep its caption and position.</span></li>
                  <li className="flex gap-2"><Trash2 className="w-4 h-4 shrink-0 mt-0.5 text-destructive" /><span><strong>Delete</strong> the photo.</span></li>
                </ul>
              </div>
            </Step>

            <Step n={5} title="Crop a photo">
              <p>
                Click the crop button to open the crop tool. Drag the corners or edges of the box, or drag inside it to move it.
                Pick a shape to lock the box: <K>Free</K>, <K>Original</K>, <K>4:3</K>, <K>3:4</K>, <K>Square</K> or <K>16:9</K>.
                Click <K>Apply crop</K> to save. Any markup on the photo is cropped with it.
              </p>
              <p>
                Changed your mind? Open the crop tool again and click <K>Restore original</K> to undo every crop on that photo.
                Markup added after cropping is removed when you restore.
              </p>
              <Shot src="crop.webp" alt="Cropping a photo to a square" />
            </Step>

            <Step n={6} title="Mark up a photo">
              <p>
                Click the pencil to open the markup tool. Pick arrow, circle or rectangle, a colour and a line width, then drag on the photo.
                Use undo to remove the last mark. Click <K>Save</K> when done. The marked-up copy is what goes in the report.
              </p>
              <Shot src="annotate.webp" alt="Marking up a photo with an arrow and a circle" />
            </Step>

            <Step n={7} title="Choose the layout and preview">
              <p>Pick how photos sit on each page:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li><K>3/page</K> or <K>2/page</K>: one photo per row, with the image number and description beside it.</li>
                <li><K>4/page</K> or <K>6/page</K>: two columns, with the image number and description under each photo.</li>
                <li><K>Optimize</K>: 3 per page when all three are landscape, otherwise 2, so tall photos get more room.</li>
              </ul>
              <p>Click <K><Eye className="w-3 h-3" /> Preview</K> to page through the report as it will print. You can switch layouts there too.</p>
              <Shot src="grid6.webp" alt="Preview of the 6 per page layout" />
              <Shot src="preview.webp" alt="Report preview on the letterhead" />
            </Step>

            <Step n={8} title="Export to Word, choosing the file size">
              <p>
                Click <K><Download className="w-3 h-3" /> Export</K>. The <strong>Compress pictures</strong> window shows the estimated
                report size for each option. Pick one and click <K>Export report</K>.
              </p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>High quality:</strong> full detail. Use it when clients zoom in on defects.</li>
                <li><strong>Print:</strong> sharp on paper, much smaller.</li>
                <li><strong>Screen:</strong> good for reading on a monitor.</li>
                <li><strong>Email:</strong> smallest. Use it when the report must fit under an email size limit.</li>
              </ul>
              <p>Compression only affects the exported file. Your photos in the app keep full quality, so you can export again at another size anytime.</p>
              <Shot src="compress.webp" alt="Compress pictures window with file sizes" narrow />
            </Step>

            <Step n={9} title="Choose where reports are saved (optional)">
              <p>
                Reports go to your browser&apos;s Downloads folder. In Chrome or Edge on a computer, open{' '}
                <K><Settings className="w-3 h-3" /> Settings</K> on the home screen and click <K><FolderOpen className="w-3 h-3" /> Choose folder…</K>{' '}
                to save straight into a job folder instead.
              </p>
              <Shot src="settings.webp" alt="Settings: save location" narrow />
            </Step>

            <Note kind="warn">
              <p><strong>Your sessions live in this browser on this device.</strong> They aren&apos;t synced to other computers or backed up.</p>
              <p>Clearing your browser&apos;s site data, or using a private window, removes them. Export the Word report before you clear anything.</p>
            </Note>
          </Section>

          {/* ---------------------------------------------------------------- TEMPLATES */}
          <Section id="templates" icon={<LayoutTemplate className="w-6 h-6 text-primary" />} title="Building a template">
            <p className="mt-4 text-sm leading-relaxed">
              A template is the letterhead every report is printed on. Open <K><LayoutTemplate className="w-3 h-3" /> Templates</K> on the home screen.
              There are two kinds:
            </p>
            <div className="grid gap-3 sm:grid-cols-2 mt-3 text-sm">
              <div className="rounded-lg border p-3">
                <p className="font-semibold flex items-center gap-2"><ImageIcon className="w-4 h-4 text-primary" /> Quick: logo only</p>
                <p className="text-muted-foreground mt-1">Upload a PNG or JPG logo. The app builds a clean letterhead with your logo, footer tagline and accent colour. Takes a minute.</p>
              </div>
              <div className="rounded-lg border p-3">
                <p className="font-semibold flex items-center gap-2"><BookOpen className="w-4 h-4 text-primary" /> Exact: your Word file</p>
                <p className="text-muted-foreground mt-1">Upload a .docx made from the standard template. Reports then match it exactly: letterhead, fonts, margins, logo placement.</p>
              </div>
            </div>
            <Shot src="add-template.webp" alt="Templates window with the Add Template form" narrow />

            <h3 className="text-lg font-display font-semibold mt-8">Quick template (logo only)</h3>
            <Step n={1} title="Click Add Template">
              <p>Give it a name, like &ldquo;Acme NDT Standard&rdquo;.</p>
            </Step>
            <Step n={2} title="Upload your logo">
              <p>Click <K>Upload Logo / Template</K> and pick a PNG or JPG. A wide logo with a transparent or white background looks best.</p>
            </Step>
            <Step n={3} title="Set the tagline, colour and layout">
              <p>The <strong>Footer Tagline</strong> prints at the bottom of each page. The <strong>Accent Colour</strong> is used for the line under the header and for the tagline. <strong>Default Layout</strong> is used for new sessions.</p>
            </Step>
            <Step n={4} title="Save, then set it as the default">
              <p>Click <K>Save Template</K>. Click the star next to it to make it the default for every new session.</p>
            </Step>

            <h3 className="text-lg font-display font-semibold mt-10">Exact template (Word file)</h3>
            <Step n={1} title="Download the standard template">
              <p>In the Templates window, click <K><Download className="w-3 h-3" /> Download</K> next to &ldquo;Start from the standard template&rdquo;. Always start from this file. The app fills specific spots in it.</p>
            </Step>
            <Step n={2} title="Edit the letterhead in Word">
              <p>Open it in Word and change what you like in the <strong>header and footer</strong>: swap in your logo, change fonts, colours, address lines and margins.</p>
              <Note kind="warn">
                <p><strong>Keep these exactly as they are.</strong> The app finds them by their text and swaps in each report&apos;s details. Don&apos;t retype, reword or delete them:</p>
                <ul className="list-disc pl-5 space-y-0.5">
                  <li>Header: the client name <em>Calgary Fuel Facilities Corporation (CFFC) c/o FSM Management Group Inc.</em></li>
                  <li>Header: the title <em>Tank 4 – Out-of-Service Inspection</em> and the label <em>Appendix D</em></li>
                  <li>Footer: the tagline <em>A Higher Level of Reliability</em> and the long project reference starting <em>208-J300295-61…</em></li>
                  <li>Page body: the photo table, including its first row (<em>Image 1 · Tank Overview</em> and the sample photo)</li>
                </ul>
                <p>You can restyle them (font, size, colour, position). Just don&apos;t change the words.</p>
              </Note>
            </Step>
            <Step n={3} title="Upload it as a new template">
              <p>
                Click <K>Add Template</K>, name it, then click <K>Upload Logo / Template</K> and choose your .docx. You&apos;ll see
                &ldquo;Exact Word formatting will be preserved&rdquo;. The logo is pulled out of the file automatically for the preview.
                Click <K>Save Template</K> and star it to make it the default.
              </p>
            </Step>
            <Step n={4} title="Test it">
              <p>Make a test session with three or four photos, fill in all four report details, and export. Open the file in Word and check the header, footer and photos.</p>
            </Step>

            <Note>
              <p><strong>If the export fails or looks wrong:</strong></p>
              <ul className="list-disc pl-5 space-y-0.5">
                <li>&ldquo;Template body table not found&rdquo; means the photo table was deleted. Start again from the downloaded template.</li>
                <li>Sample text such as &ldquo;Calgary Fuel Facilities…&rdquo; still showing means that text was edited in the template, or the field was left blank in the report.</li>
                <li>A template is saved in this browser only. To use it on another computer, upload the same .docx there.</li>
              </ul>
            </Note>
          </Section>

          {/* ---------------------------------------------------------------- INSTALL */}
          <Section id="install" icon={<Download className="w-6 h-6 text-primary" />} title="Installing the app">
            <p className="mt-4 text-sm leading-relaxed">
              Installing puts Photo Report on your desktop, Start menu or home screen. It opens in its own window and works with no internet connection.
              It&apos;s free and takes a few seconds. No app store needed.
            </p>
            <div className="mt-4 rounded-lg border bg-muted/30 p-4 flex flex-wrap items-center gap-3">
              <InstallButton />
              <p className="text-xs text-muted-foreground flex-1 min-w-[12rem]">
                If your browser supports it, an <strong>Install app</strong> button appears here. Otherwise, follow the steps for your device below.
              </p>
            </div>

            <h3 className="text-lg font-display font-semibold mt-8 flex items-center gap-2"><Monitor className="w-5 h-5" /> Windows or Mac: Chrome or Edge</h3>
            <Step n={1} title="Open the app in Chrome or Edge">
              <p>Go to <strong>208tank.github.io/photouploader</strong>.</p>
            </Step>
            <Step n={2} title="Click the install icon in the address bar">
              <p>It&apos;s at the right end of the address bar (a small screen with a down arrow).</p>
              <BrowserBar label="Click the highlighted icon, then click Install." />
              <p>
                No icon? Open the browser menu <K><MoreVertical className="w-3 h-3" /></K>. In Chrome choose <strong>Cast, save and share → Install page as app</strong>.
                In Edge choose <strong>Apps → Install this site as an app</strong>.
              </p>
            </Step>
            <Step n={3} title="Click Install">
              <p>The app opens in its own window. On Windows it&apos;s added to the Start menu. On a Mac it&apos;s in Launchpad and Applications.</p>
            </Step>

            <h3 className="text-lg font-display font-semibold mt-10 flex items-center gap-2"><Smartphone className="w-5 h-5" /> iPhone or iPad: Safari</h3>
            <Step n={1} title="Open the app in Safari">
              <p>Go to <strong>208tank.github.io/photouploader</strong>.</p>
            </Step>
            <Step n={2} title="Tap Share">
              <p>Tap <K><Share className="w-3 h-3" /> Share</K>, at the bottom of the screen on iPhone or the top on iPad.</p>
            </Step>
            <Step n={3} title="Tap Add to Home Screen">
              <p>Scroll down, tap <K><PlusSquare className="w-3 h-3" /> Add to Home Screen</K>, then tap <strong>Add</strong>.</p>
            </Step>

            <h3 className="text-lg font-display font-semibold mt-10 flex items-center gap-2"><Smartphone className="w-5 h-5" /> Android: Chrome</h3>
            <Step n={1} title="Open the app in Chrome">
              <p>Go to <strong>208tank.github.io/photouploader</strong>. You may see an &ldquo;Install app&rdquo; prompt. Tap it and you&apos;re done.</p>
            </Step>
            <Step n={2} title="Or use the menu">
              <p>Tap <K><MoreVertical className="w-3 h-3" /></K> at the top right, then <strong>Add to Home screen</strong> or <strong>Install app</strong>, then <strong>Install</strong>.</p>
            </Step>

            <h3 className="text-lg font-display font-semibold mt-10 flex items-center gap-2"><Monitor className="w-5 h-5" /> Mac: Safari</h3>
            <Step n={1} title="Add to Dock">
              <p>In Safari, choose <strong>File → Add to Dock</strong>, then click <strong>Add</strong>.</p>
            </Step>

            <Note>
              <p><strong>Updates</strong> install themselves. When a new version is out, close and reopen the app, or refresh once.</p>
              <p><strong>Your data:</strong> the installed app and the browser share the same sessions on the same device.</p>
              <p><strong>To uninstall</strong>, remove it like any other app. In the installed window you can also open the <K><MoreVertical className="w-3 h-3" /></K> menu and choose <strong>Uninstall</strong>. Uninstalling may delete your saved sessions, so export first.</p>
            </Note>
          </Section>
        </div>

        <p className="text-center text-xs text-muted-foreground mt-12">
          <Link href="/" className="underline hover:text-foreground">Back to report sessions</Link>
        </p>
      </main>
    </div>
  );
}
