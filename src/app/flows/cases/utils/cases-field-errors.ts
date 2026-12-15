export const createCasesError = (message: string, priority: number) => ({ message, priority });

export const createCasesMaxLengthError = (label: string, length: number, priority: number) => ({
  maxlength: createCasesError(`${label} must be ${length} characters or fewer`, priority),
});
