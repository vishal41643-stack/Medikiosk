export function serializePatient(patient) {
  if (!patient) return null;
  return {
    id: patient.id,
    name: patient.name,
    age: patient.age,
    gender: patient.gender,
    aadhaar: patient.aadhaar,
    created_at: patient.createdAt,
  };
}

export function serializeDoctor(doctor) {
  if (!doctor) return null;
  return {
    id: doctor.id,
    name: doctor.name,
    specialization: doctor.specialization ?? null,
    department: doctor.department ?? null,
    role: doctor.role,
    is_active: doctor.isActive,
    created_at: doctor.createdAt,
  };
}

export function serializeDoctorPublic(doctor) {
  if (!doctor) return null;
  return {
    id: doctor.id,
    name: doctor.name,
    specialization: doctor.specialization ?? null,
    department: doctor.department ?? null,
  };
}

export function serializeSession(session) {
  if (!session) return null;
  return {
    id: session.id,
    patient_id: session.patientId,
    doctor_id: session.doctorId ?? null,
    status: session.status,
    created_at: session.createdAt,
  };
}

export function serializeSessionCreate(session, patientToken, expiresAt) {
  return {
    ...serializeSession(session),
    patient_token: patientToken,
    patient_token_expires_at: expiresAt,
  };
}

export function serializeConsent(consent) {
  if (!consent) return null;
  return {
    id: consent.id,
    session_id: consent.sessionId,
    capture_consent: consent.captureConsent,
    sharing_consent: consent.sharingConsent,
    language: consent.language ?? null,
    revoked: consent.revoked,
    revoked_at: consent.revokedAt ?? null,
    created_at: consent.createdAt,
  };
}

export function serializeResponse(response) {
  if (!response) return null;
  return {
    id: response.id,
    session_id: response.sessionId,
    question: response.question,
    answer: response.answer,
    input_type: response.inputType,
    language: response.language ?? null,
    created_at: response.createdAt,
  };
}

export function serializeDocument(doc) {
  if (!doc) return null;
  let extractedDataStr = null;
  if (doc.extractedData !== null && doc.extractedData !== undefined) {
    extractedDataStr =
      typeof doc.extractedData === "string"
        ? doc.extractedData
        : JSON.stringify(doc.extractedData);
  }
  return {
    id: doc.id,
    patient_id: doc.patientId,
    session_id: doc.sessionId ?? null,
    filename: doc.filename,
    document_type: doc.documentType,
    file_path: doc.filePath,
    processing_status: doc.processingStatus,
    ocr_text: doc.ocrText ?? null,
    extracted_data: extractedDataStr,
    confidence: doc.confidence ?? null,
    created_at: doc.createdAt ?? null,
    updated_at: doc.updatedAt ?? null,
  };
}

export function serializeSummary(summary) {
  if (!summary) return null;
  const contentStr =
    typeof summary.content === "string"
      ? summary.content
      : JSON.stringify(summary.content);
  return {
    id: summary.id,
    session_id: summary.sessionId,
    content: contentStr,
    status: summary.status,
    created_at: summary.createdAt ?? null,
    updated_at: summary.updatedAt ?? null,
  };
}
