/**
 * Add Employee page (spec §5).
 *
 * - 7 fields; validation runs on blur AND on submit (validateEmployee).
 * - Duplicate-email guard (D13) checked against the merged roster at
 *   submit time (case-insensitive).
 * - Submit disabled while the POST is in flight; success/error toast
 *   driven by the thunk result; auto-reset on success (D11);
 *   manual Reset goes through ConfirmDialog (§8 bonus).
 * - On success the new record lands in `addedItems` and appears in the
 *   listing without a reload (§5 bonus — selector merge handles it).
 */
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import ConfirmDialog from '../components/ConfirmDialog/ConfirmDialog.jsx'
import { Loader } from '../components/Loader/Loader.jsx'
import ToastStack from '../components/ToastStack/ToastStack.jsx'
import { addEmployee } from '../features/employees/employeeThunks.js'
import {
  selectAllEmployees,
  selectDepartmentOptions,
} from '../features/employees/employeeSlice.js'
import { GENDERS } from '../utils/constants.js'
import { isDuplicateEmail, validateEmployee } from '../utils/validation.js'

const EMPTY_FORM = {
  firstName: '',
  lastName: '',
  email: '',
  age: '',
  gender: '',
  phone: '',
  department: '',
}

const TITLE_CASE = (value) =>
  value.charAt(0).toUpperCase() + value.slice(1)

export default function AddEmployee() {
  const dispatch = useDispatch()
  const departmentOptions = useSelector(selectDepartmentOptions)
  const allEmployees = useSelector(selectAllEmployees)
  const postStatus = useSelector((state) => state.employees.postStatus)

  const [form, setForm] = useState(EMPTY_FORM)
  const [errors, setErrors] = useState({})
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [toasts, setToasts] = useState([])

  const submitting = postStatus === 'loading'

  const pushToast = (type, message) => {
    const id = `${Date.now()}-${Math.random()}`
    setToasts((prev) => [...prev, { id, type, message }])
    setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id))
    }, 4500)
  }

  const dismissToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id))
  }

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }))
    // Clear the field's error as soon as it becomes valid again.
    if (errors[name]) {
      const nextErrors = validateEmployee({ ...form, [name]: value })
      if (!nextErrors[name]) {
        setErrors((prev) => {
          const next = { ...prev }
          delete next[name]
          return next
        })
      }
    }
  }

  const handleBlur = (name) => {
    const nextErrors = validateEmployee(form)
    setErrors((prev) => {
      const next = { ...prev }
      if (nextErrors[name]) next[name] = nextErrors[name]
      else delete next[name]
      return next
    })
  }

  const resetForm = () => {
    setForm(EMPTY_FORM)
    setErrors({})
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    const nextErrors = validateEmployee(form)
    // D13 — duplicate-submission guard (§8 bonus).
    if (!nextErrors.email && isDuplicateEmail(form.email, allEmployees)) {
      nextErrors.email = 'An employee with this email already exists.'
    }
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const result = await dispatch(
      addEmployee({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        age: Number(form.age),
        gender: form.gender,
        email: form.email.trim(),
        phone: form.phone.trim(),
        company: { department: form.department },
      }),
    )

    if (addEmployee.fulfilled.match(result)) {
      pushToast(
        'success',
        `${form.firstName.trim()} ${form.lastName.trim()} added to the registry.`,
      )
      resetForm() // D11 — auto-reset on success
    } else {
      pushToast(
        'error',
        result.payload?.message ?? 'Failed to add employee.',
      )
    }
  }

  return (
    <div className="page page--add">
      <form className="form-card" onSubmit={handleSubmit} noValidate>
        <div className="form-grid">
          <div className="form-field">
            <label htmlFor="firstName">First name</label>
            <input
              id="firstName"
              name="firstName"
              type="text"
              autoComplete="given-name"
              value={form.firstName}
              onChange={(event) => setField('firstName', event.target.value)}
              onBlur={() => handleBlur('firstName')}
              aria-invalid={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? 'firstName-error' : undefined}
            />
            {errors.firstName ? (
              <p className="form-field__error" id="firstName-error" role="alert">
                {errors.firstName}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="lastName">Last name</label>
            <input
              id="lastName"
              name="lastName"
              type="text"
              autoComplete="family-name"
              value={form.lastName}
              onChange={(event) => setField('lastName', event.target.value)}
              onBlur={() => handleBlur('lastName')}
              aria-invalid={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? 'lastName-error' : undefined}
            />
            {errors.lastName ? (
              <p className="form-field__error" id="lastName-error" role="alert">
                {errors.lastName}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={form.email}
              onChange={(event) => setField('email', event.target.value)}
              onBlur={() => handleBlur('email')}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
            />
            {errors.email ? (
              <p className="form-field__error" id="email-error" role="alert">
                {errors.email}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="age">Age</label>
            <input
              id="age"
              name="age"
              type="number"
              inputMode="numeric"
              min="1"
              max="120"
              value={form.age}
              onChange={(event) => setField('age', event.target.value)}
              onBlur={() => handleBlur('age')}
              aria-invalid={Boolean(errors.age)}
              aria-describedby={errors.age ? 'age-error' : undefined}
            />
            {errors.age ? (
              <p className="form-field__error" id="age-error" role="alert">
                {errors.age}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="gender">Gender</label>
            <select
              id="gender"
              name="gender"
              value={form.gender}
              onChange={(event) => setField('gender', event.target.value)}
              onBlur={() => handleBlur('gender')}
              aria-invalid={Boolean(errors.gender)}
              aria-describedby={errors.gender ? 'gender-error' : undefined}
            >
              <option value="">Select gender…</option>
              {GENDERS.map((gender) => (
                <option key={gender} value={gender}>
                  {TITLE_CASE(gender)}
                </option>
              ))}
            </select>
            {errors.gender ? (
              <p className="form-field__error" id="gender-error" role="alert">
                {errors.gender}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor="phone">Phone</label>
            <input
              id="phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              value={form.phone}
              onChange={(event) => setField('phone', event.target.value)}
              onBlur={() => handleBlur('phone')}
              aria-invalid={Boolean(errors.phone)}
              aria-describedby={errors.phone ? 'phone-error' : undefined}
            />
            {errors.phone ? (
              <p className="form-field__error" id="phone-error" role="alert">
                {errors.phone}
              </p>
            ) : null}
          </div>

          <div className="form-field form-field--wide">
            <label htmlFor="department">Department</label>
            <select
              id="department"
              name="department"
              value={form.department}
              onChange={(event) => setField('department', event.target.value)}
              onBlur={() => handleBlur('department')}
              aria-invalid={Boolean(errors.department)}
              aria-describedby={errors.department ? 'department-error' : undefined}
            >
              <option value="">Select department…</option>
              {departmentOptions.map((department) => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
            {errors.department ? (
              <p className="form-field__error" id="department-error" role="alert">
                {errors.department}
              </p>
            ) : null}
          </div>
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setConfirmOpen(true)}
          >
            Reset
          </button>
          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting}
          >
            {submitting ? <Loader label="Adding…" /> : 'Add Employee'}
          </button>
        </div>
      </form>

      <ConfirmDialog
        open={confirmOpen}
        title="Reset the form?"
        message="This clears every field you have filled in. This cannot be undone."
        confirmLabel="Reset"
        cancelLabel="Keep editing"
        tone="danger"
        onConfirm={() => {
          resetForm()
          setConfirmOpen(false)
        }}
        onCancel={() => setConfirmOpen(false)}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  )
}