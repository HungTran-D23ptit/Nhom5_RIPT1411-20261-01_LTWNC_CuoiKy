import { useCallback, useEffect, useState } from 'react'

import { useEventCallback, useEventListener } from 'hooks'

const IS_SERVER = typeof window === 'undefined'

export function useLocalStorage(
    key,
    initialValue,
    options = {},
) {
    const { initializeWithValue = true } = options

    const serializer = useCallback(
        value => {
            if (options.serializer) {
                return options.serializer(value)
            }

            return JSON.stringify(value)
        },
        [options],
    )

    const deserializer = useCallback(
        value => {
            if (options.deserializer) {
                return options.deserializer(value)
            }
            if (value === 'undefined') {
                return undefined
            }

            const defaultValue =
                initialValue instanceof Function ? initialValue() : initialValue

            let parsed
            try {
                parsed = JSON.parse(value)
            } catch (error) {
                console.error('Error parsing JSON:', error)
                return defaultValue
            }

            return parsed
        },
        [options, initialValue],
    )

    const readValue = useCallback(() => {
        const initialValueToUse =
            initialValue instanceof Function ? initialValue() : initialValue

        if (IS_SERVER) {
            return initialValueToUse
        }

        try {
            const raw = window.localStorage.getItem(key)
            return raw ? deserializer(raw) : initialValueToUse
        } catch (error) {
            console.warn(`Error reading localStorage key “${key}”:`, error)
            return initialValueToUse
        }
    }, [initialValue, key, deserializer])

    const [storedValue, setStoredValue] = useState(() => {
        if (initializeWithValue) {
            return readValue()
        }

        return initialValue instanceof Function ? initialValue() : initialValue
    })

    const setValue = useEventCallback(value => {
        if (IS_SERVER) {
            console.warn(
                `Tried setting localStorage key “${key}” even though environment is not a client`,
            )
        }

        try {
            const newValue = value instanceof Function ? value(readValue()) : value

            window.localStorage.setItem(key, serializer(newValue))

            setStoredValue(newValue)

            window.dispatchEvent(new StorageEvent('local-storage', { key }))
        } catch (error) {
            console.warn(`Error setting localStorage key “${key}”:`, error)
        }
    })

    const removeValue = useEventCallback(() => {
        if (IS_SERVER) {
            console.warn(
                `Tried removing localStorage key “${key}” even though environment is not a client`,
            )
        }

        const defaultValue =
            initialValue instanceof Function ? initialValue() : initialValue

        window.localStorage.removeItem(key)

        setStoredValue(defaultValue)

        window.dispatchEvent(new StorageEvent('local-storage', { key }))
    })

    useEffect(() => {
        setStoredValue(readValue())
    }, [key])

    const handleStorageChange = useCallback(
        (event) => {
            if ((event).key && (event).key !== key) {
                return
            }
            setStoredValue(readValue())
        },
        [key, readValue],
    )

    useEventListener('storage', handleStorageChange)

    useEventListener('local-storage', handleStorageChange)

    return [storedValue, setValue, removeValue]
}