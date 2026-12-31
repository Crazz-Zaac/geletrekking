'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AdminPageHeader, StatusToasts, useUnsavedChangesWarning } from '@/components/admin/form-kit'
import { useConfirm } from '@/components/admin/use-confirm'
import { FormFieldsTab } from '@/components/admin/bookings/form-fields-tab'
import { LinksTab, type NewLink } from '@/components/admin/bookings/links-tab'
import { SubmissionsTab } from '@/components/admin/bookings/submissions-tab'
import {
  createAdminBookingFormLink,
  deactivateAdminBookingFormLink,
  deleteAdminBookingFormLink,
  deleteAdminBookingSubmission,
  downloadAdminBookingPdf,
  getAdminBookingFormLinks,
  getAdminBookingSubmissions,
  getAdminTreks,
  getBookingFormTemplate,
  markAdminBookingRead,
  markAdminBookingUnread,
  resetBookingFormTemplate,
  saveBookingFormTemplate,
  type AdminBookingFormLink,
  type AdminBookingSubmission,
  type AdminTrek,
} from '@/lib/api'
import type { BookingFilter } from '@/lib/booking-status'
import { defaultBookingFormConfig, normalizeBookingFormConfig, type BookingFormConfig } from '@/lib/booking-form-config'
import { linkState } from '@/lib/booking-submission-view'
import { getAdminToken } from '@/lib/admin-auth'

const standardConfig = () => normalizeBookingFormConfig(defaultBookingFormConfig)
type View = 'bookings' | 'links' | 'fields'
const FILTERS: BookingFilter[] = ['all', 'new', 'deposit', 'confirmed']
const messageFrom = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback)

export default function AdminBookingsPage() {
  const [view, setView] = useState<View>('bookings')
  const [items, setItems] = useState<AdminBookingSubmission[]>([])
  const [links, setLinks] = useState<AdminBookingFormLink[]>([])
  const [treks, setTreks] = useState<AdminTrek[]>([])
  const [initialFilter, setInitialFilter] = useState<BookingFilter>('all')
  const [initialId, setInitialId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [formConfig, setFormConfig] = useState<BookingFormConfig>(standardConfig)
  const [savedConfig, setSavedConfig] = useState<BookingFormConfig>(standardConfig)
  const [hasSavedTemplate, setHasSavedTemplate] = useState(false)
  const [savingFields, setSavingFields] = useState(false)
  const [askConfirm, confirmDialog] = useConfirm()

  const token = getAdminToken()

  const refresh = async () => {
    if (!token) {
      setError('Your session has ended. Please log in again.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError('')
    try {
      const [submissionData, linkData] = await Promise.all([getAdminBookingSubmissions(token), getAdminBookingFormLinks(token)])
      setItems(submissionData)
      setLinks(linkData)
    } catch (err) {
      setError(messageFrom(err, "Bookings couldn't be loaded."))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    if (token) void getAdminTreks(token).then(setTreks).catch(() => setTreks([]))
    if (token) {
      void getBookingFormTemplate(token)
        .then((template) => {
          if (!template) return
          const config = normalizeBookingFormConfig(template)
          setFormConfig(config)
          setSavedConfig(config)
          setHasSavedTemplate(true)
        })
        .catch((err) => setError(messageFrom(err, "The saved form fields couldn't be loaded.")))
    }
    if (window.location.hash === '#links') setView('links')
    const params = new URLSearchParams(window.location.search)
    const filter = params.get('filter') as BookingFilter | null
    if (filter && FILTERS.includes(filter)) setInitialFilter(filter)
    if (params.get('id')) setInitialId(params.get('id'))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const activeLinkCount = links.filter((link) => linkState(link) === 'active').length
  const trekNames = treks.filter((trek) => trek.is_active !== false).map((trek) => trek.name)

  const fieldsDirty = JSON.stringify(formConfig) !== JSON.stringify(savedConfig)
  useUnsavedChangesWarning(fieldsDirty)

  const saveFields = async () => {
    if (!token) return false
    setSavingFields(true)
    setError('')
    try {
      await saveBookingFormTemplate(token, formConfig)
      setSavedConfig(formConfig)
      setHasSavedTemplate(true)
      setNotice('Form saved.')
      return true
    } catch (err) {
      setError(messageFrom(err, "The form couldn't be saved."))
      return false
    } finally {
      setSavingFields(false)
    }
  }

  const resetFields = async () => {
    if (!token) return
    if (!(await askConfirm({ title: 'Go back to the standard form?', description: 'Your saved questions will be replaced for all admins. Links already sent are not affected.', confirmLabel: 'Use standard form' }))) return
    try {
      await resetBookingFormTemplate(token)
      setFormConfig(standardConfig())
      setSavedConfig(standardConfig())
      setHasSavedTemplate(false)
      setNotice('Back to the standard form.')
    } catch (err) {
      setError(messageFrom(err, "The form couldn't be reset."))
    }
  }

  const createLink = async (link: NewLink) => {
    if (!token) return null
    setError('')
    if (fieldsDirty && !(await saveFields())) return null
    try {
      const created = await createAdminBookingFormLink(token, { ...link, formConfig })
      setLinks((prev) => [created, ...prev])
      return `${window.location.origin}${created.path || `/private-booking/${created.token}`}`
    } catch (err) {
      setError(messageFrom(err, "The link couldn't be created."))
      return null
    }
  }

  const turnOffLink = async (link: AdminBookingFormLink) => {
    if (!token) return
    if (!(await askConfirm({ title: `Turn off the link for ${link.clientName || 'this client'}?`, description: "They won't be able to open the form any more. This can't be undone, but you can create a new link.", confirmLabel: 'Turn off' }))) return
    try {
      const updated = await deactivateAdminBookingFormLink(token, link._id)
      setLinks((prev) => prev.map((item) => (item._id === updated._id ? updated : item)))
      setNotice('Link turned off.')
    } catch (err) {
      setError(messageFrom(err, "The link couldn't be turned off."))
    }
  }

  const deleteLink = async (link: AdminBookingFormLink) => {
    if (!token) return
    if (!(await askConfirm({ title: `Delete the link for ${link.clientName || 'this client'}?`, description: 'The link stops working. Any booking form already submitted is kept.', confirmLabel: 'Delete' }))) return
    try {
      await deleteAdminBookingFormLink(token, link._id)
      setLinks((prev) => prev.filter((item) => item._id !== link._id))
      setNotice('Link deleted.')
    } catch (err) {
      setError(messageFrom(err, "The link couldn't be deleted."))
    }
  }

  const setRead = async (item: AdminBookingSubmission, isRead: boolean) => {
    if (!token) return
    setItems((prev) => prev.map((entry) => (entry._id === item._id ? { ...entry, isRead } : entry)))
    try {
      const updated = isRead ? await markAdminBookingRead(token, item._id) : await markAdminBookingUnread(token, item._id)
      setItems((prev) => prev.map((entry) => (entry._id === updated._id ? updated : entry)))
    } catch (err) {
      setItems((prev) => prev.map((entry) => (entry._id === item._id ? { ...entry, isRead: item.isRead } : entry)))
      setError(messageFrom(err, "The booking couldn't be updated."))
    }
  }

  const deleteSubmission = async (item: AdminBookingSubmission) => {
    if (!token) return
    if (!(await askConfirm({ title: `Delete the booking from ${item.firstName} ${item.lastName}?`, description: "The booking form and its PDF are removed permanently. This can't be undone.", confirmLabel: 'Delete' }))) return
    try {
      await deleteAdminBookingSubmission(token, item._id)
      setItems((prev) => prev.filter((entry) => entry._id !== item._id))
      setNotice('Booking deleted.')
    } catch (err) {
      setError(messageFrom(err, "The booking couldn't be deleted."))
    }
  }

  const downloadPdf = async (item: AdminBookingSubmission) => {
    if (!token) return
    setDownloadingId(item._id)
    setError('')
    try {
      const blob = await downloadAdminBookingPdf(token, item._id)
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = item.pdfFilename || `booking-form-${item._id}.pdf`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      setError(messageFrom(err, "The PDF couldn't be downloaded."))
    } finally {
      setDownloadingId(null)
    }
  }

  const replaceItem = (updated: AdminBookingSubmission) =>
    setItems((prev) => prev.map((entry) => (entry._id === updated._id ? updated : entry)))

  const show = (next: View) => {
    setView(next)
    window.scrollTo({ top: 0 })
  }

  const back = (
    <Button variant="ghost" className="-ml-2 mb-2 gap-1.5 text-muted-foreground" onClick={() => show('bookings')}>
      <ArrowLeft className="h-4 w-4" /> Bookings
    </Button>
  )

  return (
    <>
      <StatusToasts error={error} message={notice} />
      {confirmDialog}

      {view === 'bookings' && (
        <>
          <AdminPageHeader
            className="mb-6"
            title="Bookings"
            description="Inquiries and booking forms, newest first."
            actions={
              <>
                <Button variant="outline" onClick={() => show('fields')}>Form fields</Button>
                <Button onClick={() => show('links')}>
                  Send a private booking link{activeLinkCount ? <span className="ml-1 font-mono text-xs text-white/70">{activeLinkCount} open</span> : null}
                </Button>
              </>
            }
          />
          <SubmissionsTab
            items={items}
            links={links}
            treks={treks}
            token={token}
            loading={loading}
            downloadingId={downloadingId}
            initialFilter={initialFilter}
            initialId={initialId}
            onRefresh={() => void refresh()}
            onDownload={(item) => void downloadPdf(item)}
            onSetRead={(item, isRead) => void setRead(item, isRead)}
            onDelete={(item) => void deleteSubmission(item)}
            onUpdated={replaceItem}
          />
        </>
      )}

      {view === 'links' && (
        <>
          {back}
          <AdminPageHeader className="mb-6" title="Private booking links" description="Send a guest their own booking form. Each link works once and expires after the days you choose." />
          <LinksTab
            links={links}
            trekNames={trekNames}
            customizedFields={hasSavedTemplate || fieldsDirty}
            onEditFields={() => show('fields')}
            onCreate={createLink}
            onTurnOff={(link) => void turnOffLink(link)}
            onDelete={(link) => void deleteLink(link)}
          />
        </>
      )}

      {view === 'fields' && (
        <>
          {back}
          <AdminPageHeader className="mb-6" title="Form fields" description="The questions on the private booking form." />
          <FormFieldsTab
            config={formConfig}
            dirty={fieldsDirty}
            saving={savingFields}
            onChange={setFormConfig}
            onSave={() => void saveFields()}
            onDiscard={() => setFormConfig(savedConfig)}
            onReset={() => void resetFields()}
          />
        </>
      )}
    </>
  )
}
