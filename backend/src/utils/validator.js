const validator = require('validator');

const validate = (data) => {
    if (!data || typeof data !== 'object') {
        throw new Error('Request body is required');
    }

    const mandatoryFields = ['firstName', 'emailId', 'password'];
    const hasAllFields = mandatoryFields.every(
        (key) => typeof data[key] === 'string' && data[key].trim().length > 0
    );

    if (!hasAllFields) {
        throw new Error('First name, email, and password are required');
    }

    const trimmedName = data.firstName.trim();
    if (trimmedName.length < 3 || trimmedName.length > 20) {
        throw new Error('First name must be between 3 and 20 characters');
    }

    if (!validator.isEmail(data.emailId.trim())) {
        throw new Error('Invalid email address');
    }

    if (!validator.isStrongPassword(data.password)) {
        throw new Error(
            'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol'
        );
    }
};

module.exports = validate;
